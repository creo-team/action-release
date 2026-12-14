import * as core from '@actions/core'
import * as glob from '@actions/glob'
import type * as github from '@actions/github'
import * as fs from 'fs'
import * as path from 'path'

export interface UploadAssetsOptions {
	failOnUnmatched: boolean
	overwrite: boolean
	owner: string
	patterns: string
	releaseId: number
	repo: string
	workingDirectory: string
}

type Octokit = ReturnType<typeof github.getOctokit>

const EXCLUDE_MARK = '!'

/**
 * Uploads the matched files to the release. Any failed upload fails the step, so a release is never reported
 * green without its assets; an existing asset is replaced only as its new file goes up.
 */
export async function uploadAssets(octokit: Octokit, options: UploadAssetsOptions): Promise<string[]> {
	const files = await resolveFiles(options.patterns, options.workingDirectory, options.failOnUnmatched)

	if (files.length === 0) {
		core.info('No files matched — skipping asset upload')

		return []
	}

	assertUniqueNames(files)
	core.info(`Uploading ${files.length} asset(s)`)

	const existing = options.overwrite ? await listExistingAssets(octokit, options) : new Map<string, number>()
	const uploaded: string[] = []
	const failed: string[] = []

	for (const filePath of files) {
		const name = path.basename(filePath)
		try {
			await replaceAsset(octokit, options, filePath, name, existing.get(name))
			uploaded.push(name)
			core.info(`  Uploaded: ${name}`)
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error)
			core.error(`  Failed to upload ${name}: ${message}`)
			failed.push(name)
		}
	}

	if (failed.length > 0) {
		throw new Error(`Failed to upload ${failed.length} asset(s): ${failed.join(', ')}`)
	}

	return uploaded
}

function assertUniqueNames(files: string[]): void {
	const seen = new Set<string>()

	for (const file of files) {
		const name = path.basename(file)
		if (seen.has(name)) {
			throw new Error(`Two matched files share the asset name "${name}"; release assets need unique names`)
		}
		seen.add(name)
	}
}

async function listExistingAssets(octokit: Octokit, options: UploadAssetsOptions): Promise<Map<string, number>> {
	const assets = await octokit.paginate(octokit.rest.repos.listReleaseAssets, {
		owner: options.owner,
		per_page: 100,
		release_id: options.releaseId,
		repo: options.repo,
	})

	return new Map(assets.map((asset) => [asset.name, asset.id]))
}

async function replaceAsset(
	octokit: Octokit,
	options: UploadAssetsOptions,
	filePath: string,
	name: string,
	existingId: number | undefined,
): Promise<void> {
	if (existingId !== undefined) {
		await octokit.rest.repos.deleteReleaseAsset({
			asset_id: existingId,
			owner: options.owner,
			repo: options.repo,
		})
		core.info(`  Deleted existing asset: ${name}`)
	}

	await uploadSingleAsset(octokit, options, filePath, name)
}

/**
 * Globs each include line on its own (with every `!` exclude applied) so `fail-on-unmatched-files` can name the
 * line that matched nothing, as its input description promises.
 */
async function resolveFiles(patterns: string, workingDirectory: string, failOnUnmatched: boolean): Promise<string[]> {
	const lines = patterns
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean)
	const resolve = (p: string): string => (path.isAbsolute(p) ? p : path.join(workingDirectory, p))
	const excludes = lines.filter((l) => l.startsWith(EXCLUDE_MARK)).map((l) => `${EXCLUDE_MARK}${resolve(l.slice(1))}`)
	const includes = lines.filter((l) => !l.startsWith(EXCLUDE_MARK))
	const files = new Set<string>()

	for (const line of includes) {
		const globber = await glob.create([resolve(line), ...excludes].join('\n'))
		const matched = (await globber.glob()).filter((f) => fs.statSync(f).isFile())

		if (matched.length === 0 && failOnUnmatched) {
			throw new Error(`No files matched the pattern: ${line}`)
		}
		matched.forEach((f) => files.add(f))
	}

	return [...files]
}

async function uploadSingleAsset(
	octokit: Octokit,
	options: UploadAssetsOptions,
	filePath: string,
	name: string,
): Promise<void> {
	const data = fs.readFileSync(filePath)
	const size = fs.statSync(filePath).size

	await octokit.rest.repos.uploadReleaseAsset({
		data: data as unknown as string,
		headers: {
			'content-length': size,
			'content-type': 'application/octet-stream',
		},
		name,
		owner: options.owner,
		release_id: options.releaseId,
		repo: options.repo,
	})
}
