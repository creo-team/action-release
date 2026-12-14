import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import type * as github from '@actions/github'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { uploadAssets } from '../assets'

vi.mock('@actions/core', () => ({ error: vi.fn(), info: vi.fn(), warning: vi.fn() }))

interface FakeRelease {
	assets: { id: number; name: string }[]
	calls: string[]
	octokit: Octokit
}

type Octokit = ReturnType<typeof github.getOctokit>

function createRelease(existing: string[], failingUploads: string[] = []): FakeRelease {
	const calls: string[] = []
	const assets = existing.map((name, i) => ({ id: i + 1, name }))
	const listReleaseAssets = vi.fn()
	const octokit = {
		paginate: () => Promise.resolve(assets),
		rest: {
			repos: {
				deleteReleaseAsset: (args: { asset_id: number }) => {
					calls.push(`delete:${assets.find((a) => a.id === args.asset_id)?.name ?? ''}`)

					return Promise.resolve({})
				},
				listReleaseAssets,
				uploadReleaseAsset: ({ name }: { name: string }) => {
					calls.push(`upload:${name}`)
					if (failingUploads.includes(name)) return Promise.reject(new Error('Server Error'))

					return Promise.resolve({})
				},
			},
		},
	} as unknown as Octokit

	return { assets, calls, octokit }
}

let dir: string

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'assets-'))
	fs.mkdirSync(path.join(dir, 'a'))
	fs.mkdirSync(path.join(dir, 'b'))
	fs.writeFileSync(path.join(dir, 'a', 'app.zip'), 'a')
	fs.writeFileSync(path.join(dir, 'b', 'app.zip'), 'b')
	fs.writeFileSync(path.join(dir, 'a', 'notes.txt'), 'n')
})

afterEach(() => {
	fs.rmSync(dir, { force: true, recursive: true })
})

const baseOptions = { failOnUnmatched: false, overwrite: true, owner: 'o', releaseId: 1, repo: 'r' }

describe('uploadAssets', () => {
	it('fails the step when an upload fails', async () => {
		const release = createRelease([], ['app.zip'])
		const options = { ...baseOptions, patterns: 'a/*.zip', workingDirectory: dir }
		await expect(uploadAssets(release.octokit, options)).rejects.toThrow('Failed to upload 1 asset(s): app.zip')
	})

	it('deletes an existing asset only right before its replacement goes up', async () => {
		const release = createRelease(['app.zip', 'notes.txt'], ['app.zip'])
		const options = { ...baseOptions, patterns: 'a/notes.txt\na/app.zip', workingDirectory: dir }
		await expect(uploadAssets(release.octokit, options)).rejects.toThrow()
		expect(release.calls).toEqual(['delete:notes.txt', 'upload:notes.txt', 'delete:app.zip', 'upload:app.zip'])
	})

	it('fails when any one pattern matches nothing and fail-on-unmatched-files is set', async () => {
		const release = createRelease([])
		const options = {
			...baseOptions,
			failOnUnmatched: true,
			patterns: 'a/*.zip\nmissing/*.tar',
			workingDirectory: dir,
		}
		await expect(uploadAssets(release.octokit, options)).rejects.toThrow(
			'No files matched the pattern: missing/*.tar',
		)
	})

	it('refuses two files that would share an asset name', async () => {
		const release = createRelease([])
		const options = { ...baseOptions, patterns: '*/app.zip', workingDirectory: dir }
		await expect(uploadAssets(release.octokit, options)).rejects.toThrow('share the asset name "app.zip"')
		expect(release.calls).toEqual([])
	})

	it('applies exclude lines to every include line', async () => {
		const release = createRelease([])
		const options = { ...baseOptions, patterns: 'a/*\n!a/*.txt', workingDirectory: dir }
		await expect(uploadAssets(release.octokit, options)).resolves.toEqual(['app.zip'])
	})
})
