import type * as github from '@actions/github';
import type { SemVer } from './types';
export interface CommitData {
    diff: null | string;
    hashes: string[];
    messages: string[];
}
type Octokit = ReturnType<typeof github.getOctokit>;
/**
 * Reads every commit between the previous tag and head. A failed compare fails the run: guessing an empty
 * range would ship a default-bump release with an empty changelog. Only the optional diff degrades.
 */
export declare function getCommitData(octokit: Octokit, owner: string, repo: string, headSha: string, previousTag: null | string, includeDiff: boolean): Promise<CommitData>;
/** The next prerelease number for this version and channel. A failed tag read throws rather than reusing `.1`. */
export declare function getNextChannelNumber(octokit: Octokit, owner: string, repo: string, version: SemVer, channel: string, prefix: string): Promise<number>;
export {};
