package com.techverse.server.exception;

import java.util.Map;
import lombok.Getter;

@Getter
public class CustomException extends RuntimeException {

	private final ErrorCode errorCode;
	private final Map<String, String> fieldErrors;
	/** Seconds an upstream service asked us to wait (AI provider 429); null when unknown. */
	private final Long retryAfterSeconds;

	public CustomException(ErrorCode errorCode) {
		this(errorCode, null);
	}

	public CustomException(ErrorCode errorCode, Map<String, String> fieldErrors) {
		this(errorCode, fieldErrors, null);
	}

	public CustomException(ErrorCode errorCode, Map<String, String> fieldErrors, Long retryAfterSeconds) {
		super(errorCode.getMessage());
		this.errorCode = errorCode;
		this.fieldErrors = fieldErrors;
		this.retryAfterSeconds = retryAfterSeconds;
	}
}
