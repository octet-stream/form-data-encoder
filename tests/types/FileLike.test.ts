import {File} from "node:buffer"
import {test} from "node:test"

import {File as FormDataNodeFile} from "formdata-node"
import {File as NodeFetchFile} from "node-fetch"
import {expectType} from "ts-expect"
import {File as UndiciFile} from "undici"

import type {FileLike} from "#lib/FileLike.ts"

test("File is assignable to FileLike", () => {
  expectType<FileLike>(new File([], "test.txt"))
})

test("File from formdata-node is assignable to FileLike", () => {
  expectType<FileLike>(new FormDataNodeFile([], "test.txt"))
})

test("File from undici is assignable to FileLike", () => {
  expectType<FileLike>(new UndiciFile([], "test.txt"))
})

test("File from node-fetch is assignable to FileLike", () => {
  expectType<FileLike>(new NodeFetchFile([], "test.txt"))
})
