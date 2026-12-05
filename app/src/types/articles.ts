// Shapes of the article-flow backend DTOs (server/.../dto/response/Article*Response.java).
export type WorkflowStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'CHANGES_REQUESTED'
export type PublicationStatus = 'UNPUBLISHED' | 'PUBLISHED' | 'AUTHOR_HIDDEN' | 'HIDDEN' | 'AUTHOR_DELETED' | 'REMOVED'
export type HistoryAction = 'APPROVE' | 'REQUEST_CHANGES' | 'HIDE' | 'RESTORE' | 'REMOVE' | 'AUTHOR_HIDE' | 'AUTHOR_UNHIDE' | 'AUTHOR_DELETE'

export type ArticleOption = { id: string; name: string; active?: boolean; icon?: string | null }
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number; hasNext: boolean }

export type ImageIssue = { type: 'LOCAL_FILE' | 'EXTERNAL_URL' | 'UNMANAGED_ASSET'; alt: string; source: string; occurrence: number; line: number; column: number; filename: string | null }

export type PublicationVersion = {
  id: string; versionNumber: number; title: string; summary: string | null; content: string; coverImageUrl: string | null
  topic: ArticleOption; tags: ArticleOption[]; approvedBy: string | null; approvedAt: string; contentFingerprint: string; readingMinutes: number
}

export type ArticleStatus = { workflowStatus: WorkflowStatus; publicationStatus: PublicationStatus }

export type AuthorArticle = ArticleStatus & {
  id: string; authorId: string; title: string; summary: string | null; content: string | null; coverImageUrl: string | null
  topic: ArticleOption; tags: ArticleOption[]; hasUnpublishedChanges: boolean; publishedVersion: PublicationVersion | null; imageIssues: ImageIssue[]
  moderationNote: string | null; reviewedBy: string | null; reviewedAt: string | null; publishedAt: string | null
  createdAt: string; createdBy: string | null; updatedAt: string; updatedBy: string | null
  /** Set once by a create verified through the AI flow; Author/Moderator DTOs only, never Public. */
  aiAssisted?: boolean
}

export type AuthorArticleSummary = ArticleStatus & {
  id: string; title: string; summary: string | null; coverImageUrl: string | null; topic: ArticleOption
  hasUnpublishedChanges: boolean; publishedAt: string | null; createdAt: string; updatedAt: string; aiAssisted?: boolean
}

export type HistoryEntry = {
  id: string; action: HistoryAction; note: string | null; actor: { id: string; fullName: string; avatarUrl: string | null } | null
  fromWorkflowStatus: WorkflowStatus | null; toWorkflowStatus: WorkflowStatus | null
  fromPublicationStatus: PublicationStatus | null; toPublicationStatus: PublicationStatus | null; versionNumber: number | null; createdAt: string
}

export type ArticleFields = { title: string; topicId: string; tagIds: string[]; summary: string; content: string; coverImageUrl: string | null }
// `aiGenerationId`: only on a create with action SAVE, from a verified `completed` SSE event.
export type ArticleWrite = Partial<ArticleFields> & { action: 'SAVE' | 'SUBMIT'; aiGenerationId?: string }

export type AuthorArticleFilter = {
  page: number; size: number; keyword?: string; workflowStatus?: WorkflowStatus | ''; publicationStatus?: PublicationStatus | ''
  topicId?: string; tagId?: string; sortBy?: 'CREATED_AT' | 'UPDATED_AT' | 'TITLE'; direction?: 'ASC' | 'DESC'
}

export type AuthorAction = 'viewLive' | 'withdraw' | 'discard' | 'hide' | 'unhide' | 'deleteHard' | 'deleteSoft' | 'history'

export type ArticleAuthor = { id: string; fullName: string; avatarUrl: string | null }

export type ModeratorArticleSummary = ArticleStatus & {
  id: string; title: string; summary: string | null; coverImageUrl: string | null; author: ArticleAuthor; topic: ArticleOption
  hasUnpublishedChanges: boolean; authorEligible: boolean; createdAt: string; updatedAt: string; aiAssisted?: boolean
}

/** `article` is the working copy (ArticleResponse, same shape as the Author detail); `history` holds the 5 newest entries. */
export type ModeratorArticleDetail = { article: AuthorArticle; author: ArticleAuthor; reviewToken: string; authorEligible: boolean; history: HistoryEntry[] }

export type ModeratorArticleFilter = Omit<AuthorArticleFilter, 'workflowStatus' | 'publicationStatus'> & {
  workflowStatus?: WorkflowStatus | ''; publicationStatus?: PublicationStatus | ''; authorId?: string; createdFrom?: string; createdTo?: string
}

// Reader (public) DTOs: PublishedArticleSummaryResponse/DetailResponse, RelatedArticleResponse, PublishedArticleAuthorResponse.
export type PublicArticleSummary = {
  id: string; title: string; summary: string | null; coverImageUrl: string | null; author: ArticleAuthor; topic: ArticleOption; tags: ArticleOption[]
  publishedAt: string; approvedAt: string; versionNumber: number; readingMinutes: number; saved: boolean
}
/** `GET /me/saved-articles` item (SavedArticleSummaryResponse). */
export type SavedArticleSummary = PublicArticleSummary & { savedAt: string }
export type RelatedArticle = { id: string; title: string; coverImageUrl: string | null; publishedAt: string; saved: boolean }
export type PublicArticleDetail = Omit<PublicArticleSummary, 'author'> & {
  content: string; author: ArticleAuthor & { expertise: string | null; bioExcerpt: string | null }; relatedArticles: RelatedArticle[]
}
/** `/blogs` URL state; empty strings and defaults are dropped from the URL. */
export type ReaderFilter = { keyword: string; topicId: string; tagId: string; sort: 'NEWEST' | 'OLDEST'; page: number }

export type ModeratorAction ='REQUEST_CHANGES' | 'APPROVE' | 'HIDE' | 'RESTORE' | 'REMOVE'
export type CompareField = 'title' | 'summary' | 'cover' | 'topic' | 'tags' | 'content'
