package com.techverse.server.service.impl;

import com.techverse.server.dto.response.ArticleImageIssueResponse;
import com.techverse.server.dto.response.ArticleImportResponse;
import com.techverse.server.exception.*;

import org.commonmark.node.*;
import org.commonmark.parser.IncludeSourceSpans;
import org.commonmark.parser.Parser;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.*;
import java.util.*;
import java.util.function.Predicate;

@Service
public class ArticleContentService {
    public static final int MAX_CONTENT_BYTES = 1024 * 1024;
    private static final java.util.regex.Pattern CODE_TAG =
            java.util.regex.Pattern.compile("<code>(.+?)</code>");
    private static final java.util.regex.Pattern CODE_SPAN = java.util.regex.Pattern.compile("(`+).+?\\1");
    // A word holding something tag-like, e.g. <div>, List<T>, Comparable<T>>, <input type="x">.
    private static final java.util.regex.Pattern TAG_WORD = java.util.regex.Pattern.compile(
            "[^\\s`<>]*(?:<[/!?]?[A-Za-z][^<>`\\n]*>+[^\\s`<>]*)+");

    /**
     * Wraps tag-like text outside code in backticks so Markdown shows it instead of parsing raw
     * HTML; models write {@code List<T>} or {@code <div>} bare whatever the prompt says. The result
     * still goes through {@link #validateContent}.
     */
    public static String codeSpanTags(String text) {
        if (text == null) return null;
        var out = new StringBuilder();
        boolean fenced = false;
        for (String line : text.split("\n", -1)) {
            if (!out.isEmpty()) out.append('\n');
            String marker = line.stripLeading();
            if (marker.startsWith("```") || marker.startsWith("~~~")) fenced = !fenced;
            if (fenced || marker.startsWith("```") || marker.startsWith("~~~")) {
                out.append(line);
                continue;
            }
            line = CODE_TAG.matcher(line).replaceAll(m -> java.util.regex.Matcher.quoteReplacement("`" + m.group(1) + "`"));
            var spans = CODE_SPAN.matcher(line);
            int from = 0;
            while (spans.find()) {
                out.append(wrapTags(line.substring(from, spans.start()))).append(spans.group());
                from = spans.end();
            }
            out.append(wrapTags(line.substring(from)));
        }
        return out.toString();
    }

    private static String wrapTags(String plain) {
        return TAG_WORD.matcher(plain).replaceAll(m -> java.util.regex.Matcher.quoteReplacement("`" + m.group() + "`"));
    }
    private final Parser parser =
            Parser.builder().includeSourceSpans(IncludeSourceSpans.BLOCKS_AND_INLINES).build();

    public ArticleImportResponse importFile(MultipartFile file) {
        if (file.getSize() > MAX_CONTENT_BYTES)
            throw new CustomException(ErrorCode.ARTICLE_FILE_TOO_LARGE);
        String name = Optional.ofNullable(file.getOriginalFilename()).orElse("");
        String lower = name.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(".md") && !lower.endsWith(".txt"))
            throw new CustomException(ErrorCode.ARTICLE_FILE_UNSUPPORTED);
        String text;
        try {
            byte[] bytes = file.getInputStream().readNBytes(MAX_CONTENT_BYTES + 1);
            if (bytes.length > MAX_CONTENT_BYTES)
                throw new CustomException(ErrorCode.ARTICLE_FILE_TOO_LARGE);
            text =
                    StandardCharsets.UTF_8
                            .newDecoder()
                            .onMalformedInput(CodingErrorAction.REPORT)
                            .onUnmappableCharacter(CodingErrorAction.REPORT)
                            .decode(ByteBuffer.wrap(bytes))
                            .toString();
        } catch (IOException e) {
            throw new CustomException(ErrorCode.ARTICLE_FILE_INVALID);
        }
        if (text.startsWith("\uFEFF")) text = text.substring(1);
        if (text.isBlank()
                || text.chars()
                        .anyMatch(c -> c == 0 || (c < 32 && c != '\n' && c != '\r' && c != '\t')))
            throw new CustomException(ErrorCode.ARTICLE_FILE_INVALID);
        if (lower.endsWith(".txt")) text = escapePlainText(text);
        var warnings =
                imageUrls(text).stream()
                        .filter(url -> !url.startsWith("https://"))
                        .map(url -> "Image must be uploaded and its path replaced: " + url)
                        .toList();
        // Only a display filename is returned; never use it as a filesystem path.
        String safeName = name.replace('\\', '/');
        safeName = safeName.substring(safeName.lastIndexOf('/') + 1);
        return ArticleImportResponse.builder()
                .filename(safeName)
                .content(text)
                .warnings(warnings)
                // Nothing is uploaded for an import yet, so every image needs an upload.
                .imageIssues(imageIssues(text, url -> false))
                .build();
    }

    public List<String> imageUrls(String text) {
        var urls = new ArrayList<String>();
        parser.parse(text)
                .accept(
                        new AbstractVisitor() {
                            @Override
                            public void visit(Image image) {
                                urls.add(image.getDestination());
                                visitChildren(image);
                            }
                        });
        return urls;
    }

    public void validateContent(String text) {
        if (text.getBytes(StandardCharsets.UTF_8).length > MAX_CONTENT_BYTES)
            throw new CustomException(ErrorCode.ARTICLE_FILE_TOO_LARGE);
        if (text.indexOf(0) >= 0) throw new CustomException(ErrorCode.ARTICLE_CONTENT_INVALID);
        parser.parse(text)
                .accept(
                        new AbstractVisitor() {
                            @Override
                            public void visit(HtmlBlock html) {
                                invalid();
                            }

                            @Override
                            public void visit(HtmlInline html) {
                                invalid();
                            }

                            @Override
                            public void visit(Link link) {
                                String url = link.getDestination();
                                if (!safeLink(url)) invalid();
                                visitChildren(link);
                            }

                            @Override
                            public void visit(Image image) {
                                // Drafts may keep local/external images; SUBMIT checks managed.
                                if (!safeLink(image.getDestination())) invalid();
                            }

                            private void invalid() {
                                throw new CustomException(ErrorCode.ARTICLE_CONTENT_INVALID);
                            }
                        });
    }

    /** Every image not accepted by {@code managed}, in document order. */
    public List<ArticleImageIssueResponse> imageIssues(String text, Predicate<String> managed) {
        var issues = new ArrayList<ArticleImageIssueResponse>();
        var seen = new HashMap<String, Integer>();
        parser.parse(text)
                .accept(
                        new AbstractVisitor() {
                            @Override
                            public void visit(Image image) {
                                String source = image.getDestination();
                                int occurrence = seen.merge(source, 1, Integer::sum);
                                if (!managed.test(source)) {
                                    var span = image.getSourceSpans().getFirst();
                                    issues.add(
                                            ArticleImageIssueResponse.builder()
                                                    .type(issueType(source))
                                                    .alt(altText(image))
                                                    .source(source)
                                                    .occurrence(occurrence)
                                                    .line(span.getLineIndex() + 1)
                                                    .column(span.getColumnIndex() + 1)
                                                    .filename(filename(source))
                                                    .build());
                                }
                                visitChildren(image);
                            }
                        });
        return issues;
    }

    /** max(1, ceil(words / 200)) over prose and code literals. */
    public int readingMinutes(String text) {
        int[] words = {0};
        parser.parse(text)
                .accept(
                        new AbstractVisitor() {
                            @Override
                            public void visit(Text node) {
                                words[0] += count(node.getLiteral());
                            }

                            @Override
                            public void visit(Code node) {
                                words[0] += count(node.getLiteral());
                            }

                            @Override
                            public void visit(FencedCodeBlock node) {
                                words[0] += count(node.getLiteral());
                            }

                            @Override
                            public void visit(IndentedCodeBlock node) {
                                words[0] += count(node.getLiteral());
                            }
                        });
        return Math.max(1, (words[0] + 199) / 200);
    }

    private static int count(String literal) {
        String trimmed = literal.strip();
        return trimmed.isEmpty() ? 0 : trimmed.split("\\s+").length;
    }

    private static String altText(Image image) {
        var alt = new StringBuilder();
        image.accept(
                new AbstractVisitor() {
                    @Override
                    public void visit(Text text) {
                        alt.append(text.getLiteral());
                    }
                });
        return alt.toString();
    }

    private static ArticleImageIssueResponse.Type issueType(String source) {
        try {
            var uri = java.net.URI.create(source);
            if (uri.getScheme() == null) return ArticleImageIssueResponse.Type.LOCAL_FILE;
            return "res.cloudinary.com".equalsIgnoreCase(uri.getHost())
                    ? ArticleImageIssueResponse.Type.UNMANAGED_ASSET
                    : ArticleImageIssueResponse.Type.EXTERNAL_URL;
        } catch (IllegalArgumentException e) {
            return ArticleImageIssueResponse.Type.LOCAL_FILE;
        }
    }

    /** Display hint for matching an uploaded file; never used as a filesystem path. */
    private static String filename(String source) {
        String path = source.replaceFirst("[?#].*$", "").replace('\\', '/');
        String name = path.substring(path.lastIndexOf('/') + 1);
        try {
            name = java.net.URLDecoder.decode(name.replace("+", "%2B"), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ignored) {
            // keep the raw name when it is not valid percent-encoding
        }
        return name.isBlank() ? "image" : name;
    }

    private boolean safeLink(String url) {
        if (url.chars().anyMatch(c -> c <= 32 || c == 127)
                || url.startsWith("//")
                || url.indexOf('\\') >= 0) return false;
        try {
            var uri = java.net.URI.create(url);
            String scheme = uri.getScheme();
            return scheme == null
                    || Set.of("https", "http", "mailto").contains(scheme.toLowerCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private String escapePlainText(String text) {
        var result = new StringBuilder();
        for (char c : text.toCharArray()) {
            if ("\\`*_{}[]<>()#+-.!|~>".indexOf(c) >= 0) result.append('\\');
            result.append(c);
        }
        return result.toString();
    }
}
