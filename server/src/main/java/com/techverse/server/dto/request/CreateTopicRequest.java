package com.techverse.server.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateTopicRequest(
		@NotBlank(message = "Topic name is required")
		@Size(max = 100, message = "Topic name must not exceed 100 characters")
		@Schema(example = "Backend") String name,
		@Size(max = 500, message = "Topic description must not exceed 500 characters")
		@Schema(example = "Server-side development and architecture") String description,
		@Size(max = 100, message = "Topic icon must be an Iconify id from logos, devicon, lucide or simple-icons")
		@Pattern(regexp = "^(logos|devicon|lucide|simple-icons):[a-z0-9]+(-[a-z0-9]+)*$",
				message = "Topic icon must be an Iconify id from logos, devicon, lucide or simple-icons")
		@Schema(description = "Optional Iconify id <set>:<name>", example = "logos:java") String icon
) {
	public CreateTopicRequest {
		name = name == null ? null : name.strip();
		description = description == null || description.isBlank() ? null : description.strip();
		icon = icon == null || icon.isBlank() ? null : icon.strip();
	}
}
