#!/usr/bin/env node
/**
 * Validates `preview-and-e2e.yml` workflow_dispatch inputs before checkout
 * and writes `lib_ref` and `expected_sha` to `GITHUB_OUTPUT`.
 */
import { gitRef, hexSha, subpath, writeOutputs } from './validate.mjs';

const libRef = gitRef(process.env['INPUT_LIB_REF'] || '', 'lib_ref');
const rawSha = process.env['INPUT_EXPECTED_SHA'] || '';
const expectedSha = rawSha ? hexSha(rawSha, 'expected_sha') : '';
const rawSubpath = process.env['INPUT_SUBPATH'] || '';
if (rawSubpath) subpath(rawSubpath, 'subpath');

writeOutputs({ lib_ref: libRef, expected_sha: expectedSha }, { required: true });
