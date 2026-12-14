import { describe, expect, it } from 'vitest'
import type * as github from '@actions/github'
import { findPreviousTag } from '../previous-release'

type Octokit = ReturnType<typeof github.getOctokit>

function createOctokit(tagNames: string[]): Octokit {
	return {
		rest: {
			repos: {
				listTags: () => Promise.resolve({ data: tagNames.map((name) => ({ name })) }),
			},
		},
	} as unknown as Octokit
}

describe('findPreviousTag latest-tag', () => {
	it('ignores tags without the configured prefix', async () => {
		const octokit = createOctokit(['web-1.0.0', 'v9.0.0', '3.0.0'])
		const tag = await findPreviousTag(octokit, 'o', 'r', 'latest-tag', { tagPrefix: 'web-' })
		expect(tag).toBe('web-1.0.0')
	})

	it('ignores unprefixed tags when the prefix is v', async () => {
		const octokit = createOctokit(['v1.0.0', '1.1.0'])
		const tag = await findPreviousTag(octokit, 'o', 'r', 'latest-tag', { tagPrefix: 'v' })
		expect(tag).toBe('v1.0.0')
	})

	it('ignores tags without the configured suffix', async () => {
		const octokit = createOctokit(['1.0.0-app', '2.0.0'])
		const tag = await findPreviousTag(octokit, 'o', 'r', 'latest-tag', { tagSuffix: '-app' })
		expect(tag).toBe('1.0.0-app')
	})

	it('still reads v-prefixed tags when no prefix is configured', async () => {
		const octokit = createOctokit(['v1.2.0', '1.1.0'])
		const tag = await findPreviousTag(octokit, 'o', 'r', 'latest-tag')
		expect(tag).toBe('v1.2.0')
	})
})

describe('findPreviousTag tag-pattern', () => {
	it('orders matches by version after stripping the configured prefix', async () => {
		const octokit = createOctokit(['web-1.0.0', 'web-1.10.0', 'web-1.2.0'])
		const tag = await findPreviousTag(octokit, 'o', 'r', 'tag-pattern', {
			matchPattern: 'web-*',
			tagPrefix: 'web-',
		})
		expect(tag).toBe('web-1.10.0')
	})
})
