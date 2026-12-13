import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'

const root = path.join(__dirname, '..', '..')
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf-8')
const actionYml = fs.readFileSync(path.join(root, 'action.yml'), 'utf-8')

function getActionDefault(input: string): string {
	const match = new RegExp(`\\n  ${input}:\\n(?:    .*\\n)*?    default: '([^']*)'`).exec(actionYml)
	if (!match) throw new Error(`No default for ${input} in action.yml`)

	return match[1]
}

describe('README examples', () => {
	it('never expands a step output inside a shell command', () => {
		const unsafe = readme.split('\n').filter((line) => /run:.*\$\{\{\s*steps\.|echo .*\$\{\{\s*steps\./.test(line))
		expect(unsafe).toEqual([])
	})

	it('uses only runners an outside user has', () => {
		expect(readme).not.toMatch(/runs-on: creo-/)
	})

	it('states the tag-prefix default that action.yml sets', () => {
		const documented = /\| `tag-prefix` \| `([^`]*)` \|/.exec(readme)?.[1]
		expect(documented === "''" ? '' : documented).toBe(getActionDefault('tag-prefix'))
	})
})
