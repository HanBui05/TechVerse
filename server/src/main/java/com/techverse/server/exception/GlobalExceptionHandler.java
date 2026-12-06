package com.techverse.server.exception;

import com.techverse.server.controller.AuthorAiController;
import com.techverse.server.service.AuthorAiService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.validation.BindException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

	@ExceptionHandler(CustomException.class)
	ResponseEntity<ErrorResponse> handleCustomException(CustomException exception, HttpServletRequest request) {
		return error(exception.getErrorCode(), request, exception.getFieldErrors(), exception.getRetryAfterSeconds());
	}

	/** Same envelope, plus the AI allowance left after the refund (author AI endpoints). */
	@ExceptionHandler(AuthorAiService.QuotaAwareException.class)
	ResponseEntity<ErrorResponse> handleQuotaAware(AuthorAiService.QuotaAwareException exception, HttpServletRequest request) {
		var response = error(exception.getErrorCode(), request, exception.getFieldErrors(), exception.getRetryAfterSeconds());
		return ResponseEntity.status(response.getStatusCode())
				.header(AuthorAiController.QUOTA_LIMIT, String.valueOf(exception.getQuota().limit()))
				.header(AuthorAiController.QUOTA_REMAINING, String.valueOf(exception.getQuota().remaining()))
				.body(response.getBody());
	}

	@ExceptionHandler(AuthorizationDeniedException.class)
	ResponseEntity<ErrorResponse> handleAuthorizationDenied(HttpServletRequest request) {
		return error(ErrorCode.ACCESS_DENIED, request, null);
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	ResponseEntity<ErrorResponse> handleValidationException(
			MethodArgumentNotValidException exception,
			HttpServletRequest request
	) {
		Map<String, String> fieldErrors = new LinkedHashMap<>();
		for (FieldError fieldError : exception.getBindingResult().getFieldErrors()) {
			fieldErrors.putIfAbsent(fieldError.getField(), fieldError.getDefaultMessage());
		}
		exception.getBindingResult().getGlobalErrors().forEach(error ->
				fieldErrors.putIfAbsent("confirmPassword", error.getDefaultMessage()));

		return error(ErrorCode.VALIDATION_ERROR, request, fieldErrors);
	}

	@ExceptionHandler(BindException.class)
	ResponseEntity<ErrorResponse> handleBindingException(BindException exception, HttpServletRequest request) {
		Map<String, String> fieldErrors = new LinkedHashMap<>();
		for (FieldError fieldError : exception.getBindingResult().getFieldErrors()) {
			fieldErrors.putIfAbsent(fieldError.getField(), fieldError.getDefaultMessage());
		}
		return error(ErrorCode.VALIDATION_ERROR, request, fieldErrors);
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	ResponseEntity<ErrorResponse> handleArgumentTypeMismatch(
			MethodArgumentTypeMismatchException exception,
			HttpServletRequest request
	) {
		return error(ErrorCode.VALIDATION_ERROR, request, Map.of(exception.getName(), "Invalid value"));
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	ResponseEntity<ErrorResponse> handleDataIntegrityViolation(
			DataIntegrityViolationException exception,
			HttpServletRequest request
	) {
		return error(ErrorCode.DATA_CONFLICT, request, null);
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	ResponseEntity<ErrorResponse> handleMalformedRequest(HttpServletRequest request) {
		return error(ErrorCode.MALFORMED_REQUEST, request, null);
	}

	@ExceptionHandler({org.springframework.web.bind.MissingRequestHeaderException.class,
			org.springframework.web.multipart.support.MissingServletRequestPartException.class,
			org.springframework.web.bind.MissingServletRequestParameterException.class})
	ResponseEntity<ErrorResponse> handleMissingInput(HttpServletRequest request) {
		return error(ErrorCode.MALFORMED_REQUEST, request, null);
	}

	@ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
	ResponseEntity<ErrorResponse> handleLargeUpload(HttpServletRequest request) {
		return error(request.getRequestURI().endsWith("/users/me/avatar")
				? ErrorCode.AVATAR_FILE_TOO_LARGE : ErrorCode.ARTICLE_FILE_TOO_LARGE, request, null);
	}

	@ExceptionHandler(org.springframework.web.HttpMediaTypeNotSupportedException.class)
	ResponseEntity<ErrorResponse> handleUnsupportedMedia(HttpServletRequest request) {
		return error(request.getRequestURI().endsWith("/users/me/avatar")
				? ErrorCode.AVATAR_FILE_UNSUPPORTED : ErrorCode.ARTICLE_FILE_UNSUPPORTED, request, null);
	}

	@ExceptionHandler(org.springframework.web.multipart.MultipartException.class)
	ResponseEntity<ErrorResponse> handleInvalidMultipart(HttpServletRequest request) {
		return error(ErrorCode.MALFORMED_REQUEST, request, null);
	}

	@ExceptionHandler(OptimisticLockingFailureException.class)
	ResponseEntity<ErrorResponse> handleOptimisticConflict(HttpServletRequest request) {
		return error(ErrorCode.DATA_CONFLICT, request, null);
	}

	@ExceptionHandler(Exception.class)
	ResponseEntity<ErrorResponse> handleUnexpectedException(Exception exception, HttpServletRequest request) {
		log.error("Unexpected error for {}", request.getRequestURI(), exception);
		return error(ErrorCode.INTERNAL_ERROR, request, null);
	}

	private ResponseEntity<ErrorResponse> error(
			ErrorCode errorCode,
			HttpServletRequest request,
			Map<String, String> fieldErrors
	) {
		return error(errorCode, request, fieldErrors, null);
	}

	private ResponseEntity<ErrorResponse> error(
			ErrorCode errorCode,
			HttpServletRequest request,
			Map<String, String> fieldErrors,
			Long retryAfterSeconds
	) {
		ErrorResponse body = ErrorResponse.builder()
				.status(errorCode.getStatus().value())
				.code(errorCode.getCode())
				.message(errorCode.getMessage())
				.error(errorCode.getStatus().getReasonPhrase())
				.timestamp(Instant.now())
				.path(request.getRequestURI())
				.fieldErrors(fieldErrors)
				.retryAfterSeconds(retryAfterSeconds)
				.build();
		return ResponseEntity.status(errorCode.getStatus()).body(body);
	}
}
