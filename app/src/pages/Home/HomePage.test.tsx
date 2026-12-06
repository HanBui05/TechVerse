import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { HomePage } from './HomePage'
import { copy } from '../../data/i18n'
import { toneFor } from '@/lib/utils'

afterEach(cleanup)
const renderHome = (language: 'vi' | 'en' = 'vi') => render(<MemoryRouter><HomePage t={copy[language]} /></MemoryRouter>)

// The home page must not advertise features that do not exist yet.
it('has no placeholder cards, empty course section or community links', () => {
  const { container } = renderHome()
  for (const text of ['FEATURED CONTENT', 'TechVerse journal', 'Khóa học nổi bật', 'GitHub Community', 'Discord Community', 'Đang cập nhật']) {
    expect(screen.queryByText(new RegExp(text, 'i'))).toBeNull()
  }
  expect(container.querySelector('.hero-aside, .community-grid, .courses-section, .course-empty, .blog-card')).toBeNull()
  expect(screen.queryAllByRole('link').map(link => link.getAttribute('href'))).not.toContain('https://github.com/HanBui05/TechVerse')
})

it('keeps one hero with the title, a fuller description and both actions', () => {
  renderHome()
  const heading = screen.getByRole('heading', { level: 1 })
  expect(heading.textContent).toContain(copy.vi.heroTitle)
  expect(heading.querySelector('span')?.textContent).toBe('TechVerse')
  expect(screen.getByText(copy.vi.heroDescription)).not.toBeNull()
  expect(screen.getByRole('link', { name: new RegExp(copy.vi.explore) }).getAttribute('href')).toBe('/courses')
  expect(screen.getByRole('link', { name: new RegExp(copy.vi.interview) }).getAttribute('href')).toBe('/interview')
})

it.each(['vi', 'en'] as const)('has a longer %s hero description', language => {
  expect(copy[language].heroDescription.length).toBeGreaterThanOrEqual(150)
})

it('holds a placeholder while the course list loads, so the quick links never flash before the featured course', async () => {
  let fail: () => void = () => {}
  vi.stubGlobal('fetch', vi.fn((url: string) => url.includes('/courses') ? new Promise((_, reject) => { fail = () => reject(new TypeError('offline')) }) : Promise.reject(new TypeError('offline'))))
  try {
    renderHome()
    expect(screen.getByLabelText('Đang tải khóa học').getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByRole('link', { name: /Khóa học có lộ trình/ })).toBeNull()
    fail()
    // No course to feature: the quick links take the slot only after the list has answered.
    expect(await screen.findByRole('link', { name: /Khóa học có lộ trình/ })).toBeTruthy()
    expect(screen.queryByLabelText('Đang tải khóa học')).toBeNull()
  } finally { vi.unstubAllGlobals() }
})

it('colors technology tags with the shared tone helper', () => {
  renderHome()
  const tags = screen.getAllByRole('listitem').map(item => item.querySelector<HTMLElement>('[data-slot="badge"]')!)
  expect(tags.map(tag => tag.textContent)).toEqual(['Git & GitHub', 'Spring Boot', 'Docker', 'Artificial Intelligence', 'Backend Development'])
  // Same tag, same tone as on article pages; the row still shows several colors (D-016).
  expect(tags.map(tag => tag.dataset.tone)).toEqual(tags.map(tag => toneFor(tag.textContent!)))
  expect(new Set(tags.map(tag => tag.dataset.tone)).size).toBeGreaterThanOrEqual(4)
})
