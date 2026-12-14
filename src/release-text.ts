import * as fs from 'fs'
import { renderTemplate } from './template'
import type { ActionConfig, TemplateVariables } from './types'

export type ReleaseTextConfig = Pick<
	ActionConfig,
	'body' | 'bodyPath' | 'bodyTemplate' | 'changelog' | 'name' | 'nameTemplate'
>

const DEFAULT_BODY_TEMPLATE = "## What's Changed\n\n{{changelog}}\n\n**Full Changelog**: {{compare_url}}"

/**
 * Renders the release name, then the body ending with the action footer. The name comes first and is stored in
 * `variables.release_name`, so a body template can use `{{release_name}}`. A body that already placed the footer
 * through `{{action_release_footer}}` keeps it where it is, once.
 */
export function buildReleaseText(
	config: ReleaseTextConfig,
	variables: TemplateVariables,
	primaryTag: string,
	actionFooter: string,
): { body: string; releaseName: string } {
	const releaseName = getReleaseName(config, variables, primaryTag)
	variables.release_name = releaseName

	const body = renderBodySource(config, variables)

	if (!body) return { body: actionFooter, releaseName }
	if (body.includes(actionFooter)) return { body, releaseName }

	return { body: `${body}\n\n${actionFooter}`, releaseName }
}

function getReleaseName(config: ReleaseTextConfig, variables: TemplateVariables, primaryTag: string): string {
	if (config.name) return renderTemplate(config.name, variables)
	if (config.nameTemplate) return renderTemplate(config.nameTemplate, variables)

	return primaryTag
}

function renderBodySource(config: ReleaseTextConfig, variables: TemplateVariables): string {
	if (config.bodyTemplate) return renderTemplate(config.bodyTemplate, variables)
	if (config.bodyPath) return renderTemplate(fs.readFileSync(config.bodyPath, 'utf-8'), variables)
	if (config.body) return renderTemplate(config.body, variables)
	if (config.changelog) return renderTemplate(DEFAULT_BODY_TEMPLATE, variables)

	return ''
}
