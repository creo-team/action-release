import { describe, expect, it, vi } from 'vitest'
import type * as github from '@actions/github'
import { getCommitData, getNextChannelNumber } from '../commits'

vi.mock('@actions/core', () => ({ info: vi.fn(), warning: vi.fn() }))

interface CompareArgs {
	mediaType?: { format: string }
	page?: number
}

type Octokit = ReturnType<typeof github.getOctokit>

function createCommit(index: number): { commit: { message: string }; sha: string } {
	return { commit: { message: `fix: change ${index}` }, sha: `sha${index}` }
}

function createCompareOctokit(totalCommits: number, options: { diffFails?: boolean; fails?: boolean } = {}): Octokit {
	const all = Array.from({ length: totalCommits }, (_, i) => createCommit(i))
	const compareCommitsWithBasehead = (args: CompareArgs): Promise<unknown> => {
		if (args.mediaType) {
			return options.diffFails ? Promise.reject(new Error('diff too large')) : Promise.resolve({ data: 'diff' })
		}
		if (options.fails) return Promise.reject(new Error('Server Error'))
		const page = args.page ?? 1
		const perPage = 100

		return Promise.resolve({
			data: { commits: all.slice((page - 1) * perPage, page * perPage), total_commits: totalCommits },
		})
	}

	return { rest: { repos: { compareCommitsWithBasehead } } } as unknown as Octokit
}

describe('getCommitData', () => {
	it('fails instead of returning an empty range when the compare fails', async () => {
		const octokit = createCompareOctokit(3, { fails: true })
		await expect(getCommitData(octokit, 'o', 'r', 'head', 'v1.0.0', false)).rejects.toThrow(
			'Could not compare v1.0.0...head',
		)
	})

	it('keeps the commits when only the diff fails', async () => {
		const octokit = createCompareOctokit(3, { diffFails: true })
		const data = await getCommitData(octokit, 'o', 'r', 'head', 'v1.0.0', true)
		expect(data.messages).toHaveLength(3)
		expect(data.diff).toBeNull()
	})

	it('reads every page of a long compare', async () => {
		const octokit = createCompareOctokit(260)
		const data = await getCommitData(octokit, 'o', 'r', 'head', 'v1.0.0', false)
		expect(data.hashes).toHaveLength(260)
		expect(data.hashes[259]).toBe('sha259')
	})

	it('returns an empty range when there is no previous tag', async () => {
		const data = await getCommitData(createCompareOctokit(0), 'o', 'r', 'head', null, false)
		expect(data).toEqual({ diff: null, hashes: [], messages: [] })
	})
})

describe('getNextChannelNumber', () => {
	const version = { major: 1, minor: 3, patch: 0 }

	it('counts past the highest existing prerelease', async () => {
		const listTags = (): Promise<unknown> =>
			Promise.resolve({ data: [{ name: 'v1.3.0-beta.1' }, { name: 'v1.3.0-beta.4' }, { name: 'v1.2.0' }] })
		const octokit = { rest: { repos: { listTags } } } as unknown as Octokit
		await expect(getNextChannelNumber(octokit, 'o', 'r', version, 'beta', 'v')).resolves.toBe(5)
	})

	it('fails instead of reusing .1 when the tags cannot be read', async () => {
		const listTags = (): Promise<unknown> => Promise.reject(new Error('Server Error'))
		const octokit = { rest: { repos: { listTags } } } as unknown as Octokit
		await expect(getNextChannelNumber(octokit, 'o', 'r', version, 'beta', 'v')).rejects.toThrow('Server Error')
	})
})
