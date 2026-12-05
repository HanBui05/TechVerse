import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { ArticleCard } from './ArticleCard'
import { publicSummaryFixture as article } from '../../test/articleFixtures'

afterEach(cleanup)

// jsdom cannot reach the Iconify API: icons render as a placeholder carrying the id.
vi.mock('@iconify/react', () => ({ Icon: ({ icon }: { icon: string }) => <span data-icon={icon} /> }))

function Detail() {
  const location = useLocation()
  return <p>detail {location.pathname} from {(location.state as { from: string }).from}</p>
}
const renderCard = (props: Partial<Parameters<typeof ArticleCard>[0]> = {}) => render(<MemoryRouter initialEntries={['/blogs?topicId=java']}>
  <Routes><Route path="/blogs" element={<ArticleCard article={article} from="/blogs?topicId=java" {...props} />} /><Route path="/blogs/:id" element={<Detail />} /></Routes>
</MemoryRouter>)

it('shows topic, title, summary, at most 3 tags + “+N”, reading time, author and an unpressed save button', () => {
  renderCard()
  expect(screen.getAllByText('Java').length).toBeGreaterThan(0)
  expect(screen.getByRole('heading', { name: 'Spring Boot từ đầu' })).not.toBeNull()
  expect(screen.getByText('Tóm tắt Spring')).not.toBeNull()
  expect(['Spring', 'JPA', 'REST'].map(name => screen.getByText(name))).toHaveLength(3)
  expect(screen.queryByText('Docker')).toBeNull()
  expect(screen.getByText('+2').getAttribute('title')).toBe('và 2 thẻ khác')
  expect(screen.getByText('6 phút đọc')).not.toBeNull()
  expect(screen.getByText('Trần B')).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Lưu bài viết' }).getAttribute('aria-pressed')).toBe('false')
})

it('links title and “Read more” to the detail carrying the list URL in router state', async () => {
  const user = userEvent.setup()
  renderCard()
  expect(screen.getByRole('link', { name: 'Đọc tiếp: Spring Boot từ đầu' }).getAttribute('href')).toBe('/blogs/pub-1')
  await user.click(screen.getByRole('link', { name: 'Spring Boot từ đầu' }))
  expect(screen.getByText('detail /blogs/pub-1 from /blogs?topicId=java')).not.toBeNull()
})

it('uses the cover when present and an English copy on demand', () => {
  const { container } = renderCard({ article: { ...article, coverImageUrl: 'https://res.cloudinary.com/demo/c.png', saved: true, tags: [] }, language: 'en' })
  expect(container.querySelector('img[src="https://res.cloudinary.com/demo/c.png"]')?.getAttribute('loading')).toBe('lazy')
  expect(screen.getByText('6 min read')).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Save article' }).getAttribute('aria-pressed')).toBe('true')
})

it('renders no save control for a management account (canSave=false)', () => {
  renderCard({ canSave: false })
  expect(screen.queryByRole('button', { name: 'Lưu bài viết' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Đọc tiếp: Spring Boot từ đầu' })).not.toBeNull()
})

// The topic shows the admin's Iconify icon, or its initials when none is chosen.
it('shows the chosen topic icon on the empty cover and the badge, initials without one', () => {
  const { container, unmount } = renderCard({ article: { ...article, topic: { id: 'java', name: 'Java', icon: 'logos:java' } } })
  expect(container.querySelectorAll('[data-icon="logos:java"]')).toHaveLength(2)
  unmount()
  const plain = renderCard({ article: { ...article, topic: { id: 'java', name: 'Java', icon: null } } })
  expect(plain.container.querySelector('[data-icon]')).toBeNull()
  expect(screen.getByText('JA')).not.toBeNull()
  expect(screen.getByText('J')).not.toBeNull()
})
