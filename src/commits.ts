import * as core from '@actions/core'
import type * as github from '@actions/github'
import { listTags } from './previous-release'
import type { SemVer } from './types'

export interface CommitData {
	diff: null | string
	hashes: string[]
	messages: string[]
}

type Octokit = ReturnType<typeof github.getOctokit>

const COMPARE_PER_PAGE = 100

/**
 * Reads every commit between the previous tag and head. A failed compare fails the run: guessing an empty
 * range would ship a default-bump release with an empty changelog. Only the optional diff degrades.
 */
export async function getCommitData(
	octokit: Octokit,
	owner: string,
	repo: string,
	headSha: string,
	previousTag: null | string,
	includeDiff: boolean,
): Promise<CommitData> {
	if (!previousTag) {
		return { diff: null, hashes: [], messages: [] }
	}

	const basehead = `${previousTag}...${headSha}`
	const commits = await listCompareCommits(octokit, owner, repo, basehead)

	const messages = commits.map((c) => c.commit.message).filter((m): m is string => typeof m === 'string')
	const hashes = commits.map((c) => c.sha).filter((s): s is string => typeof s === 'string')
	const diff = includeDiff ? await getCompareDiff(octokit, owner, repo, basehead) : null

	return { diff, hashes, messages }
}

/** The next prerelease number for this version and channel. A failed tag read throws rather than reusing `.1`. */
export async function getNextChannelNumber(
	octokit: Octokit,
	owner: string,
	repo: string,
	version: SemVer,
	channel: string,
	prefix: string,
): Promise<number> {
	const pattern = `${prefix}${version.major}.${version.minor}.${version.patch}-${channel}.`
	const tags = await listTags(octokit, owner, repo)

	const numbers = tags
		.filter((name) => name.startsWith(pattern))
		.map((name) => parseInt(name.substring(pattern.length), 10))
		.filter((num) => !isNaN(num))

	return Math.max(0, ...numbers) + 1
}

async function getCompareDiff(octokit: Octokit, owner: string, repo: string, basehead: string): Promise<null | string> {
	try {
		const { data } = await octokit.rest.repos.compareCommitsWithBasehead({
			basehead,
			mediaType: { format: 'diff' },
			owner,
			repo,
		})

		return data as unknown as string
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		core.warning(`Could not read the diff for ${basehead}; continuing without it: ${message}`)

		return null
	}
}

async function listCompareCommits(
	octokit: Octokit,
	owner: string,
	repo: string,
	basehead: string,
): Promise<{ commit: { message: string }; sha: string }[]> {
	const commits: { commit: { message: string }; sha: string }[] = []

	for (let page = 1; ; page++) {
		const { data } = await octokit.rest.repos
			.compareCommitsWithBasehead({ basehead, owner, page, per_page: COMPARE_PER_PAGE, repo })
			.catch((error: unknown) => {
				const message = error instanceof Error ? error.message : String(error)
				throw new Error(`Could not compare ${basehead}: ${message}`)
			})

		commits.push(...data.commits)

		if (data.commits.length === 0 || commits.length >= data.total_commits) return commits
	}
}
