import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import App from '../../App'
import { InterviewListPage } from './InterviewListPage'
import { InterviewDetailPage } from './InterviewDetailPage'
import { InterviewTopicsPage } from './InterviewTopicsPage'
import { InterviewStudyPage } from './InterviewStudyPage'
import { setAccessToken } from '../../services/api/client'
import type { InterviewTopicOverview, PublishedInterviewQuestion } from '../../types/interview'

afterEach(() => {
  cleanup()
  setAccessToken(null)
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

const json = (data: unknown, status = 200, code?: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ status, code, message: 'English message', data }), { status, headers })

const page = (content: unknown[], totalElements = content.length) => ({
  content,
  page: 0,
  size: 12,
  totalElements,
  totalPages: 1,
  hasNext: false,
})

const publishedQuestion = (over: Partial<PublishedInterviewQuestion> = {}): PublishedInterviewQuestion => ({
  id: 'q1',
  topic: { id: 'sql', name: 'SQL' },
  level: 'MEDIUM',
  question: 'Giải thích cơ chế ACID trong cơ sở dữ liệu quan hệ?',
  author: { id: 'a1', fullName: 'Nguyễn A', avatarUrl: null },
  publishedAt: '2026-11-15T00:00:00Z',
  hasHint: true,
  viewer: { reviewed: false, saved: false },
  ...over,
})

function Where() {
  const l = useLocation()
  return (
    <output data-testid="where">
      {l.pathname}
      {l.search}
      {l.state ? JSON.stringify(l.state) : ''}
    </output>
  )
}

const renderList = (path = '/interview/questions', authenticated = false) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/interview/questions" element={<InterviewListPage language="vi" authenticated={authenticated} />} />
        <Route path="/interview/:id" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )

const renderDetail = (authenticated = false, path = '/interview/q1') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/interview/:id" element={<InterviewDetailPage language="vi" authenticated={authenticated} />} />
        <Route path="/interview" element={<Where />} />
        <Route path="/login" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )

it('lists published questions, syncs filters with URL, hides personal mark controls from guests, and rolls back failed card save', async () => {
  let failMark = false
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v1/interview-questions/options') return json([{ id: 'sql', name: 'SQL' }])
    if (url.pathname === '/api/v1/interview-questions/q1/mark' && init?.method === 'PUT') {
      if (failMark) return json(null, 503, 'INTERVIEW_STORAGE_UNAVAILABLE')
      const body = JSON.parse(String(init.body))
      return json({ reviewed: false, saved: Boolean(body.saved) })
    }
    return json(page([publishedQuestion()]))
  })
  vi.stubGlobal('fetch', fetchMock)

  // Guest view: no mark filter and no save button
  const guestView = renderList('/interview/questions', false)
  expect(await screen.findByRole('link', { name: /Giải thích cơ chế ACID/ })).toBeTruthy()
  expect(screen.queryByRole('group', { name: 'Trạng thái cá nhân' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Lưu bài viết' })).toBeNull()
  guestView.unmount()

  // Signed-in learner view: personal mark filter, URL filter sync, and inline save button with rollback
  setAccessToken('learner')
  const user = userEvent.setup()
  renderList('/interview/questions', true)
  await screen.findByRole('link', { name: /Giải thích cơ chế ACID/ })
  await user.click(within(screen.getByRole('group', { name: 'Trạng thái cá nhân' })).getByRole('button', { name: 'Đã lưu' }))
  await user.selectOptions(screen.getByLabelText('Mức độ'), 'HARD')
  await waitFor(() =>
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('mark=SAVED') && String(u).includes('level=HARD'))).toBe(true),
  )

  const saveBtn = screen.getByRole('button', { name: 'Lưu bài viết' })
  expect(saveBtn.getAttribute('aria-pressed')).toBe('false')
  failMark = true
  await user.click(saveBtn)
  await waitFor(() => expect(saveBtn.getAttribute('aria-pressed')).toBe('false'))
  expect(await screen.findByText('Dịch vụ đang gián đoạn. Hãy thử lại.')).toBeTruthy()
})

it('shows Guest the question on /interview/:id without calling /answer and sends them to /login with returnTo', async () => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v1/interview-questions/q1') return json(publishedQuestion({ viewer: null }))
    return json(null, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  renderDetail(false)

  expect(await screen.findByText('Giải thích cơ chế ACID trong cơ sở dữ liệu quan hệ?')).toBeTruthy()
  expect(screen.getByText('Đăng nhập để xem gợi ý, đáp án mẫu và luyện trả lời.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Xem gợi ý' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Xem đáp án mẫu' })).toBeNull()
  expect(screen.queryByText('Luyện trả lời')).toBeNull()
  expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/answer'))).toBe(false)

  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  expect(screen.getByTestId('where').textContent).toBe('/login{"returnTo":"/interview/q1"}')
})

it('fetches /answer lazily on first click of Xem gợi ý (showing only the hint) and reuses cached response for Xem đáp án mẫu', async () => {
  let answerCalls = 0
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v1/interview-questions/q1') return json(publishedQuestion())
    if (url.pathname === '/api/v1/me/interview-feedback/quota') return json({ limit: 15, remaining: 14 })
    if (url.pathname === '/api/v1/interview-questions/q1/answer') {
      answerCalls++
      return json({
        hint: 'Gợi ý: Hãy nêu Atomicity, Consistency, Isolation, Durability.',
        sampleAnswer: 'Đáp án mẫu đầy đủ cho câu hỏi ACID.',
      })
    }
    if (url.pathname === '/api/v1/interview-questions/q1/mark' && init?.method === 'PUT') {
      const body = JSON.parse(String(init.body))
      return json({ reviewed: Boolean(body.reviewed), saved: Boolean(body.saved) })
    }
    return json(null, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  setAccessToken('learner')
  const user = userEvent.setup()
  renderDetail(true)

  expect(await screen.findByText('Giải thích cơ chế ACID trong cơ sở dữ liệu quan hệ?')).toBeTruthy()
  expect(answerCalls).toBe(0)

  // First click on "Xem gợi ý": calls /answer once and shows ONLY the hint
  await user.click(screen.getByRole('button', { name: 'Xem gợi ý' }))
  expect(await screen.findByText('Gợi ý: Hãy nêu Atomicity, Consistency, Isolation, Durability.')).toBeTruthy()
  expect(screen.queryByText('Đáp án mẫu đầy đủ cho câu hỏi ACID.')).toBeNull()
  expect(answerCalls).toBe(1)

  // Clicking "Xem đáp án mẫu" reveals the sample answer from cache without calling /answer a second time
  await user.click(screen.getByRole('button', { name: 'Xem đáp án mẫu' }))
  expect(await screen.findByText('Đáp án mẫu đầy đủ cho câu hỏi ACID.')).toBeTruthy()
  expect(answerCalls).toBe(1)

  // Mark as reviewed & Save toggles
  await user.click(screen.getByRole('button', { name: 'Đánh dấu đã ôn' }))
  expect(await screen.findByRole('button', { name: 'Đã ôn' })).toBeTruthy()
})

it('runs AI feedback flow: updates quota from headers, shows verdict/strengths/missing/advice/disclaimer, retries temporary errors, and locks on 0 quota', async () => {
  let failFeedback: { status: number; code: string; headers?: Record<string, string> } | null = null
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v1/interview-questions/q1') return json(publishedQuestion())
    if (url.pathname === '/api/v1/me/interview-feedback/quota') return json({ limit: 15, remaining: 2 })
    if (url.pathname === '/api/v1/interview-questions/q1/feedback' && init?.method === 'POST') {
      if (failFeedback) {
        const { status, code, headers } = failFeedback
        failFeedback = null
        return json(null, status, code, headers)
      }
      return json(
        {
          verdict: 'PARTIAL',
          strengths: ['Nêu đúng Atomicity và Consistency'],
          missing: ['Chưa giải thích các mức Isolation', 'Thiếu ví dụ về Durability'],
          advice: 'Hãy bổ sung ví dụ về Read Committed và Serializable để câu trả lời thuyết phục hơn.',
        },
        200,
        undefined,
        { 'X-AI-Quota-Limit': '15', 'X-AI-Quota-Remaining': '1' },
      )
    }
    return json(null, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  setAccessToken('learner')
  const user = userEvent.setup()
  renderDetail(true)

  expect(await screen.findByText('Còn 2/15 lượt hôm nay')).toBeTruthy()

  // Empty answer validation
  await user.click(screen.getByRole('button', { name: 'Nhận xét bằng AI' }))
  expect(screen.getByText('Câu trả lời cần từ 1 đến 4.000 ký tự.')).toBeTruthy()

  fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), {
    target: { value: 'ACID gồm Atomicity và Consistency giúp giao dịch toàn vẹn.' },
  })

  // Temporary AI failure shows Retry button
  failFeedback = { status: 502, code: 'AI_PROVIDER_UNAVAILABLE' }
  await user.click(screen.getByRole('button', { name: 'Nhận xét bằng AI' }))
  expect(await screen.findByText('Dịch vụ AI đang gián đoạn. Hãy thử lại.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))

  // Success displays verdict badge, strengths, missing, advice, disclaimer, and updated quota from headers
  expect(await screen.findByText('Đúng một phần')).toBeTruthy()
  expect(screen.getByText('Bạn làm tốt')).toBeTruthy()
  expect(screen.getByText('Lời khuyên')).toBeTruthy()
  expect(screen.getByText('Nêu đúng Atomicity và Consistency')).toBeTruthy()
  expect(screen.getByText('Chưa giải thích các mức Isolation')).toBeTruthy()
  expect(screen.getByText('Hãy bổ sung ví dụ về Read Committed và Serializable để câu trả lời thuyết phục hơn.')).toBeTruthy()
  expect(screen.getByText('Nhận xét do AI tạo, có thể chưa chính xác. Hãy đối chiếu với đáp án mẫu.')).toBeTruthy()
  expect(screen.getByText('Còn 1/15 lượt hôm nay')).toBeTruthy()

  // Next call hits AI_QUOTA_EXCEEDED -> locks button and shows out-of-quota text
  failFeedback = { status: 429, code: 'AI_QUOTA_EXCEEDED', headers: { 'X-AI-Quota-Limit': '15', 'X-AI-Quota-Remaining': '0' } }
  await user.click(screen.getByRole('button', { name: 'Nhận xét bằng AI' }))
  expect(await screen.findAllByText('Bạn đã dùng hết lượt AI hôm nay.')).toHaveLength(2)
  expect((screen.getByRole('button', { name: 'Nhận xét bằng AI' }) as HTMLButtonElement).disabled).toBe(true)
})

it('hides quota count and keeps button enabled when GET /me/interview-feedback/quota fails with 503, and shows unavailable state on 404 question', async () => {
  let missingQuestion = false
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v1/interview-questions/q1') {
      return missingQuestion ? json(null, 404, 'INTERVIEW_QUESTION_NOT_FOUND') : json(publishedQuestion())
    }
    if (url.pathname === '/api/v1/me/interview-feedback/quota') return json(null, 503, 'AI_STORAGE_UNAVAILABLE')
    return json(null, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  setAccessToken('learner')
  renderDetail(true)

  const btn = (await screen.findByRole('button', { name: 'Nhận xét bằng AI' })) as HTMLButtonElement
  expect(btn.disabled).toBe(false)
  expect(screen.queryByText(/lượt hôm nay/)).toBeNull()

  cleanup()
  missingQuestion = true
  renderDetail(true)
  expect(await screen.findByText('Câu hỏi không còn khả dụng.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Về danh sách' }).getAttribute('href')).toBe('/interview')
})

it('redirects ADMIN and MODERATOR away from /interview and /interview/:id without calling the public interview API', async () => {
  let roles: string[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = new URL(String(input)).pathname
    if (path.endsWith('/auth/refresh')) return json({ accessToken: 'tok2', expiresAt: '', expiresIn: 900 })
    if (path === '/api/v1/users/me') {
      return json({
        id: 'u1',
        fullName: 'Staff',
        email: 'staff@example.com',
        roles,
        phoneNumber: null,
        dateOfBirth: null,
        avatarUrl: null,
        createdAt: '',
        updatedAt: '',
      })
    }
    return json(page([]))
  })
  vi.stubGlobal('fetch', fetchMock)

  for (const [r, home] of [
    [['MODERATOR'], '/moderator'],
    [['ADMIN'], '/admin'],
  ] as const) {
    for (const path of ['/interview', '/interview/q1']) {
      roles = [...r]
      localStorage.setItem('techverse-authenticated', 'true')
      setAccessToken('tok')
      fetchMock.mockClear()
      render(
        <MemoryRouter initialEntries={[path]}>
          <App />
          <Where />
        </MemoryRouter>,
      )
      // A cold App render (lazy chunks + profile) can take over the 1 s default on this machine.
      await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(home), { timeout: 5000 })
      expect(fetchMock.mock.calls.filter(([u]) => String(u).includes('/api/v1/interview-questions'))).toHaveLength(0)
      cleanup()
    }
  }
})

// ------------------------------------------------------------------ topic overview + study page

const topicOverview = (over: Partial<InterviewTopicOverview> = {}): InterviewTopicOverview => ({
  id: 'sql',
  name: 'SQL',
  description: 'Truy vấn và giao dịch',
  icon: null,
  total: 3,
  levels: { EASY: 1, MEDIUM: 2, HARD: 0 },
  reviewed: null,
  ...over,
})

const renderTopics = (authenticated = false) =>
  render(
    <MemoryRouter initialEntries={['/interview']}>
      <Routes>
        <Route path="/interview" element={<InterviewTopicsPage language="vi" authenticated={authenticated} />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )

const renderStudy = (path: string, authenticated = false) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/interview/topics/:topicId" element={<><InterviewStudyPage language="vi" authenticated={authenticated} /><Where /></>} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )

it('shows topic cards with counts and levels, filters by name, and hides progress and shortcuts from guests', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json([topicOverview(), topicOverview({ id: 'git', name: 'Git', description: null, total: 1, levels: { EASY: 0, MEDIUM: 0, HARD: 1 } })])))
  const user = userEvent.setup()
  renderTopics(false)

  const card = await screen.findByRole('link', { name: /SQL/ })
  expect(card.getAttribute('href')).toBe('/interview/topics/sql')
  expect(within(card).getByText('Dễ 1')).toBeTruthy()
  expect(within(card).getByText('Vừa 2')).toBeTruthy()
  expect(within(card).queryByText(/Khó/)).toBeNull()
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Câu đã lưu' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Xem tất cả câu hỏi' }).getAttribute('href')).toBe('/interview/questions')

  await user.type(screen.getByRole('searchbox', { name: 'Tìm chủ đề…' }), 'git')
  expect(screen.queryByRole('link', { name: /SQL/ })).toBeNull()
  expect(screen.getByRole('link', { name: /Git/ })).toBeTruthy()

  await user.clear(screen.getByRole('searchbox', { name: 'Tìm chủ đề…' }))
  await user.type(screen.getByRole('searchbox', { name: 'Tìm chủ đề…' }), 'acid')
  expect(screen.getByText('Không có chủ đề khớp “acid”.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Tìm “acid” trong mọi câu hỏi' }).getAttribute('href')).toBe('/interview/questions?keyword=acid')
})

it('shows progress and shortcuts to a learner, and an error block with retry when topics fail', async () => {
  let fail = true
  vi.stubGlobal('fetch', vi.fn(async () => (fail ? json(null, 503, 'X') : json([topicOverview({ reviewed: 1 })]))))
  setAccessToken('learner')
  const user = userEvent.setup()
  renderTopics(true)

  expect(await screen.findByText('Dịch vụ đang gián đoạn. Hãy thử lại.')).toBeTruthy()
  fail = false
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('progressbar', { name: 'Đã ôn 1/3' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Câu đã lưu' }).getAttribute('href')).toBe('/interview/questions?mark=SAVED')
  expect(screen.getByRole('link', { name: 'Câu đã ôn' }).getAttribute('href')).toBe('/interview/questions?mark=REVIEWED')
})

it('studies a topic: unknown ?q= opens the first question, rows and Next follow the filtered list, and marking updates progress', async () => {
  const questions = [
    publishedQuestion({ id: 'q1', level: 'EASY', question: 'Câu **một** về ACID?' }),
    publishedQuestion({ id: 'q2', level: 'MEDIUM', question: 'Câu hai về index?', viewer: { reviewed: true, saved: false } }),
    publishedQuestion({ id: 'q3', level: 'MEDIUM', question: 'Câu ba về MVCC?' }),
  ]
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v1/interview-questions/topics') return json([topicOverview({ reviewed: 1 })])
    if (url.pathname === '/api/v1/interview-questions/q1/mark' && init?.method === 'PUT') return json({ reviewed: true, saved: false })
    if (url.pathname === '/api/v1/me/interview-feedback/quota') return json({ limit: 15, remaining: 15 })
    if (url.pathname === '/api/v1/interview-questions') return json(page(questions))
    return json(null, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  setAccessToken('learner')
  const user = userEvent.setup()
  renderStudy('/interview/topics/sql?q=missing', true)

  expect(await screen.findByText('Câu 1/3')).toBeTruthy()
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/interview/topics/sql?q=q1'))
  expect(fetchMock.mock.calls.some(([u]) => String(u).includes('topicId=sql') && String(u).includes('size=50'))).toBe(true)
  // Rows are plain text: markdown marks are dropped.
  expect(screen.getByRole('button', { name: /Câu một về ACID\?/ }).getAttribute('aria-current')).toBe('true')
  expect((screen.getByRole('button', { name: 'Câu trước' }) as HTMLButtonElement).disabled).toBe(true)

  await user.click(screen.getByRole('button', { name: 'Câu tiếp theo' }))
  expect(screen.getByTestId('where').textContent).toBe('/interview/topics/sql?q=q2')
  expect(screen.getByText('Câu 2/3')).toBeTruthy()

  // "Not reviewed" skips q2, so Next from q1 goes to q3.
  await user.click(screen.getByRole('button', { name: /Câu một về ACID/ }))
  await user.click(screen.getByRole('button', { name: 'Chưa ôn' }))
  expect(screen.queryByRole('button', { name: /Câu hai về index/ })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Câu tiếp theo' }))
  expect(screen.getByTestId('where').textContent).toBe('/interview/topics/sql?q=q3')

  await user.click(screen.getByRole('button', { name: /Câu một về ACID/ }))
  await user.click(screen.getByRole('button', { name: 'Đánh dấu đã ôn' }))
  expect(await screen.findByRole('progressbar', { name: 'Đã ôn 2/3' })).toBeTruthy()
})

it('shows topicGone without calling the list for an unknown topic, and guests get numbers instead of review circles', async () => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v1/interview-questions/topics') return json([topicOverview()])
    if (url.pathname === '/api/v1/interview-questions') return json(page([publishedQuestion({ viewer: null })]))
    return json(null, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  renderStudy('/interview/topics/nope')
  expect(await screen.findByText('Chủ đề không còn hoặc chưa có câu hỏi công khai.')).toBeTruthy()
  expect(fetchMock.mock.calls.some(([u]) => new URL(String(u)).pathname === '/api/v1/interview-questions')).toBe(false)
  cleanup()

  const user = userEvent.setup()
  renderStudy('/interview/topics/sql')
  expect(await screen.findByText('Câu 1/3')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Chưa ôn' })).toBeNull()
  expect(screen.queryByRole('progressbar')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  expect(screen.getByTestId('where').textContent).toBe('/login{"returnTo":"/interview/topics/sql?q=q1"}')
})

it('links the old detail page back to its topic study page', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json(publishedQuestion({ viewer: null }))))
  renderDetail(false)
  const crumb = await screen.findByRole('link', { name: 'SQL' })
  expect(crumb.getAttribute('href')).toBe('/interview/topics/sql?q=q1')
})
