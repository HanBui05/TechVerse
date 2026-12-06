package com.techverse.server.service.impl;

import com.techverse.server.dto.request.ExerciseSetRequest.AiQuestions;
import com.techverse.server.dto.request.ExerciseSetRequest.Question;
import com.techverse.server.enums.ExerciseType;
import com.techverse.server.exception.CustomException;
import com.techverse.server.exception.ErrorCode;
import com.techverse.server.properties.AiAssistProperties;
import com.techverse.server.service.AuthorAiService.QuotaAwareException;
import com.techverse.server.service.impl.AiPromptFactory.ExerciseInput;
import com.techverse.server.service.impl.AiRateLimitService.Kind;
import com.techverse.server.service.impl.AiRateLimitService.Quota;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.ai.openai.OpenAiChatModel.ResponseFormat;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;

/** AI question suggestions for an exercise set. Suggestions are never saved; only the {@code ai_assisted} flag is. */
@Slf4j
@Service
@RequiredArgsConstructor
public class ExerciseAiService {
    private static final JsonMapper STRICT =
            JsonMapper.builder().enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();

    record QuizItem(String content, String codeSnippet, String codeLanguage, List<String> options,
            Integer correctIndex, String explanation) {}

    record QuizOutput(List<QuizItem> questions) {}

    record CardItem(String front, String back) {}

    record CardOutput(List<CardItem> questions) {}

    record Check(Integer index, Boolean ok, String reason) {}

    record CheckOutput(List<Check> results) {}

    // Low enough for accurate answers, high enough that suggestions vary; the check must not vary at all.
    private static final double GENERATE_TEMPERATURE = 0.4;
    private static final double CHECK_TEMPERATURE = 0.0;

    /** {@code version} is the set's version after the flag was set, for the next {@code PUT questions}. */
    public record Suggestions(List<Question> questions, int requested, int version) {}

    public record Result(Suggestions body, Quota quota) {}

    private final ObjectProvider<ChatModel> chatModels;
    private final AuthorExerciseService exercises;
    private final AiRateLimitService limits;
    private final AiGenerationRegistry registry;
    private final AiPromptFactory prompts;
    private final AiProviderExceptionMapper providerErrors;
    private final AiAssistProperties properties;
    private final PlatformTransactionManager transactionManager;
    private final Clock clock;

    public Result suggest(UUID actor, UUID setId, AiQuestions r) {
        var tx = new TransactionTemplate(transactionManager);
        // Short transaction: locks are released before the provider call.
        var ctx = tx.execute(s -> exercises.aiContext(actor, setId, r.count(), r.version()));
        ChatModel model = chatModels.getIfAvailable();
        if (model == null) throw new CustomException(ErrorCode.AI_CONFIGURATION_INVALID);
        // Shares the Author's DRAFT slot, so an article draft in progress also blocks this.
        UUID slot = registry.start(actor, Kind.DRAFT, properties.exerciseTimeout());
        try {
            var reservation = limits.reserve(actor, Kind.EXERCISE);
            Instant started = clock.instant();
            try {
                var input = new ExerciseInput(ctx.type().name(), ctx.title(), ctx.description(), ctx.topic(),
                        ctx.difficulty().name(), ctx.existing(), r.instruction(), r.sourceText(), r.count());
                var seen = new HashSet<String>();
                ctx.existing().forEach(q -> seen.add(sameText(q)));
                Instant deadline = started.plus(properties.exerciseTimeout());
                var generated = generate(model, ctx.type(), input, deadline);
                var candidates = generated.stream()
                        .map(q -> exercises.aiUsable(ctx.type(), q)).filter(Objects::nonNull)
                        .filter(q -> seen.add(sameText(ctx.type() == ExerciseType.FLASHCARD ? q.front() : q.content())))
                        .limit(r.count()).toList();
                if (candidates.isEmpty())
                    throw invalid("none of " + generated.size() + " suggestions passed the save checks or were new");
                var usable = verified(model, input, candidates, deadline).stream().map(ExerciseAiService::shuffled).toList();
                if (usable.isEmpty()) throw invalid("the check confirmed none of " + candidates.size() + " questions");
                int version = tx.execute(s -> exercises.markAiAssisted(actor, setId, usable.size(), r.version()));
                log.info("AI exercise actor={} outcome=OK n={} ms={}", actor, usable.size(), elapsedMs(started));
                return new Result(new Suggestions(usable, r.count(), version), reservation.quota());
            } catch (RuntimeException e) {
                Quota refunded = limits.refund(reservation);
                CustomException mapped = providerErrors.map(e);
                ErrorCode code = mapped.getErrorCode();
                log.info("AI exercise actor={} outcome={} ms={}", actor, code.getCode(), elapsedMs(started));
                throw refunded == null
                        ? new CustomException(code, null, mapped.getRetryAfterSeconds())
                        : new QuotaAwareException(code, refunded, mapped.getRetryAfterSeconds());
            }
        } finally {
            registry.finish(slot);
        }
    }

    /**
     * A strict second pass at temperature 0 keeps only the questions it confirms (one right answer, correct facts);
     * a skipped index counts as not confirmed. Unreadable output is invalid; the caller refunds.
     */
    private List<Question> verified(ChatModel model, ExerciseInput in, List<Question> candidates, Instant deadline) {
        var items = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < candidates.size(); i++) {
            var q = candidates.get(i);
            var item = new LinkedHashMap<String, Object>();
            item.put("index", i);
            if (q.options() == null) {
                item.put("front", q.front());
                item.put("back", q.back());
            } else {
                item.put("content", q.content());
                item.put("codeSnippet", Objects.requireNonNullElse(q.codeSnippet(), ""));
                item.put("options", q.options());
                item.put("correctIndex", q.correctIndex());
                item.put("explanation", q.explanation());
            }
            items.add(item);
        }
        String schema = schemaOf(CheckOutput.class);
        String text = call(model, prompts.exerciseVerify(in, items, schema, options(model, formatOf(schema), deadline, CHECK_TEMPERATURE)));
        CheckOutput out;
        try {
            out = STRICT.readValue(text, CheckOutput.class);
        } catch (JacksonException e) {
            throw invalid("the check output was unreadable");
        }
        if (out == null || out.results() == null) throw invalid("the check output was unreadable");
        var confirmed = new HashSet<Integer>();
        for (var c : out.results()) if (c != null && Boolean.TRUE.equals(c.ok()) && c.index() != null) confirmed.add(c.index());
        var kept = new ArrayList<Question>();
        for (int i = 0; i < candidates.size(); i++) if (confirmed.contains(i)) kept.add(candidates.get(i));
        log.info("AI exercise check kept={}/{}", kept.size(), candidates.size());
        return kept;
    }

    /** Existing questions reach this service cut at 200 characters, so compare that much, case and spacing ignored. */
    private static String sameText(String s) {
        String t = s.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        return t.length() > 200 ? t.substring(0, 200) : t;
    }

    /** Models favour the first slots for the right answer; reorder the options and follow the correct one. */
    private static Question shuffled(Question q) {
        if (q.options() == null) return q;
        String correct = q.options().get(q.correctIndex());
        var options = new ArrayList<>(q.options());
        Collections.shuffle(options, ThreadLocalRandom.current());
        return new Question(q.content(), q.codeSnippet(), q.codeLanguage(), List.copyOf(options),
                options.indexOf(correct), q.explanation(), q.front(), q.back());
    }

    private long elapsedMs(Instant started) {
        return Duration.between(started, clock.instant()).toMillis();
    }

    private List<Question> generate(ChatModel model, ExerciseType type, ExerciseInput in, Instant deadline) {
        return type == ExerciseType.FLASHCARD
                ? generate(model, in, deadline, CardOutput.class, CardOutput::questions,
                        c -> new Question(null, null, null, null, null, null, c.front(), c.back()))
                : generate(model, in, deadline, QuizOutput.class, QuizOutput::questions,
                        q -> new Question(q.content(), q.codeSnippet(), q.codeLanguage(), q.options(),
                                q.correctIndex(), q.explanation(), null, null));
    }

    /** The call and its one repair share a single deadline and a single reserved use. */
    private <O, I> List<Question> generate(ChatModel model, ExerciseInput in, Instant deadline, Class<O> out,
            Function<O, List<I>> items, Function<I, Question> map) {
        String schema = schemaOf(out);
        var format = formatOf(schema);
        String text = call(model, prompts.exercise(in, schema, options(model, format, deadline, GENERATE_TEMPERATURE)));
        var parsed = parse(text, out, items);
        if (parsed == null) {
            text = call(model, prompts.exerciseRepair(in, schema, text, options(model, format, deadline, GENERATE_TEMPERATURE)));
            parsed = parse(text, out, items);
        }
        if (parsed == null) throw invalid("the model output was unreadable or empty after the repair");
        return parsed.stream().filter(Objects::nonNull).map(map).toList();
    }

    /** Logs why (a static reason, never the generated text) before the caller refunds and reports it. */
    private static CustomException invalid(String reason) {
        log.warn("AI exercise invalid output: {}", reason);
        return new CustomException(ErrorCode.AI_OUTPUT_INVALID);
    }

    private <O, I> List<I> parse(String text, Class<O> out, Function<O, List<I>> items) {
        try {
            var o = STRICT.readValue(text, out);
            var list = o == null ? null : items.apply(o);
            return list == null || list.isEmpty() ? null : list;
        } catch (JacksonException e) {
            return null;
        }
    }

    // Groq's strict mode rejects `format` on non-strings (Spring AI adds int32 to Integer): 400 AI_PROVIDER_REQUEST_REJECTED.
    private static String schemaOf(Class<?> out) {
        return new BeanOutputConverter<>(out).getJsonSchema().replaceAll(",?\\s*\"format\"\\s*:\\s*\"(?:int32|int64|float|double)\"", "");
    }

    private static ResponseFormat formatOf(String schema) {
        return ResponseFormat.builder().type(ResponseFormat.Type.JSON_SCHEMA).jsonSchema(schema).strict(true).build();
    }

    private OpenAiChatOptions options(ChatModel model, ResponseFormat format, Instant deadline, double temperature) {
        Duration left = Duration.between(clock.instant(), deadline);
        if (left.isNegative() || left.isZero()) throw new CustomException(ErrorCode.AI_TIMEOUT);
        return prompts.options(model, properties.exerciseTokens(), left, format).mutate().temperature(temperature).build();
    }

    private String call(ChatModel model, Prompt prompt) {
        var response = model.call(prompt);
        Generation result = response == null ? null : response.getResult();
        if (result == null) throw new CustomException(ErrorCode.AI_PROVIDER_UNAVAILABLE);
        if ("length".equalsIgnoreCase(result.getMetadata().getFinishReason()))
            throw new CustomException(ErrorCode.AI_OUTPUT_TRUNCATED);
        return Objects.requireNonNullElse(result.getOutput().getText(), "");
    }
}
