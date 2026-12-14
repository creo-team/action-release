import type { ActionConfig, TemplateVariables } from './types';
export type ReleaseTextConfig = Pick<ActionConfig, 'body' | 'bodyPath' | 'bodyTemplate' | 'changelog' | 'name' | 'nameTemplate'>;
/**
 * Renders the release name, then the body ending with the action footer. The name comes first and is stored in
 * `variables.release_name`, so a body template can use `{{release_name}}`. A body that already placed the footer
 * through `{{action_release_footer}}` keeps it where it is, once.
 */
export declare function buildReleaseText(config: ReleaseTextConfig, variables: TemplateVariables, primaryTag: string, actionFooter: string): {
    body: string;
    releaseName: string;
};
