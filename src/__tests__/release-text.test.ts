import { describe, expect, it } from 'vitest'
import { buildReleaseText } from '../release-text'
import { buildTemplateVariables } from '../template'

const FOOTER = '---\n\nCreated by action-release'
const TAG = 'v1.2.0'

describe('buildReleaseText', () => {
	it('fills {{release_name}} in the body', () => {
		const config = { bodyTemplate: 'Release {{release_name}}', changelog: false, nameTemplate: '{{tag}} "Otter"' }
		const text = buildReleaseText(config, buildTemplateVariables({ tag: TAG }), TAG, FOOTER)

		expect(text.releaseName).toBe('v1.2.0 "Otter"')
		expect(text.body).toBe(`Release v1.2.0 "Otter"\n\n${FOOTER}`)
	})

	it('names the release after its tag when no name is configured', () => {
		const text = buildReleaseText({ changelog: false }, buildTemplateVariables({ tag: TAG }), TAG, FOOTER)
		expect(text.releaseName).toBe(TAG)
	})

	it('does not repeat a footer the template already placed', () => {
		const config = { bodyTemplate: '{{action_release_footer}}\n\nNotes', changelog: false }
		const variables = buildTemplateVariables({ action_release_footer: FOOTER })
		const text = buildReleaseText(config, variables, TAG, FOOTER)

		expect(text.body).toBe(`${FOOTER}\n\nNotes`)
	})

	it('uses only the footer when there is no body source', () => {
		const text = buildReleaseText({ changelog: false }, buildTemplateVariables({}), TAG, FOOTER)
		expect(text.body).toBe(FOOTER)
	})
})
