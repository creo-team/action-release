import type * as github from '@actions/github'
import { describe, expect, it, vi } from 'vitest'
import { findExistingRelease } from '../release'

vi.mock('@actions/core', () => ({ info: vi.fn(), warning: vi.fn() }))

interface FakeRelease {
	draft: boolean
	html_url: string
	id: number
	tag_name: string
	upload_url: string
}

type Octokit = ReturnType<typeof github.getOctokit>

function createOctokit(pages: FakeRelease[][]): Octokit {
	async function* iterator(): AsyncGenerator<{ data: FakeRelease[] }> {
		for (const data of pages) yield await Promise.resolve({ data })
	}
	const published = pages.flat().filter((r) => !r.draft)
	const getReleaseByTag = ({ tag }: { tag: string }): Promise<unknown> => {
		const release = published.find((r) => r.tag_name === tag)

		return release ? Promise.resolve({ data: release }) : Promise.reject(new Error('Not Found'))
	}

	return {
		paginate: { iterator },
		rest: { repos: { getReleaseByTag, listReleases: vi.fn() } },
	} as unknown as Octokit
}

function createRelease(id: number, tag: string, draft: boolean): FakeRelease {
	return { draft, html_url: `https://example.test/${tag}`, id, tag_name: tag, upload_url: 'upload' }
}

describe('findExistingRelease', () => {
	it('finds a draft release, so re-runs do not create another', async () => {
		const octokit = createOctokit([[createRelease(1, 'v1.0.0', false)], [createRelease(7, 'v1.1.0', true)]])
		await expect(findExistingRelease(octokit, 'o', 'r', 'v1.1.0')).resolves.toMatchObject({ id: 7, tag: 'v1.1.0' })
	})

	it('returns null when no release has the tag', async () => {
		const octokit = createOctokit([[createRelease(1, 'v1.0.0', false)]])
		await expect(findExistingRelease(octokit, 'o', 'r', 'v2.0.0')).resolves.toBeNull()
	})
})
