import type * as github from '@actions/github';
export interface UploadAssetsOptions {
    failOnUnmatched: boolean;
    overwrite: boolean;
    owner: string;
    patterns: string;
    releaseId: number;
    repo: string;
    workingDirectory: string;
}
type Octokit = ReturnType<typeof github.getOctokit>;
/**
 * Uploads the matched files to the release. Any failed upload fails the step, so a release is never reported
 * green without its assets; an existing asset is replaced only as its new file goes up.
 */
export declare function uploadAssets(octokit: Octokit, options: UploadAssetsOptions): Promise<string[]>;
export {};
