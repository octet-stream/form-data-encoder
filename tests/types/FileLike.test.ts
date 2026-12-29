import {File} from "node:buffer"
import {suite, test} from "node:test"

import {File as FormDataNodeFile} from "formdata-node"
import {File as NodeFetchFile} from "node-fetch"
import {expectType} from "ts-expect"

import type {FileLike} from "#lib/types/FileLike.ts"

suite("Types for File-like objects", () => {
  test("File is assignable to FileLike", () => {
    expectType<FileLike>(new File([], "test.txt"))
  })

  test("File from formdata-node is assignable to FileLike", () => {
    expectType<FileLike>(new FormDataNodeFile([], "test.txt"))
  })

  test("File from node-fetch is assignable to FileLike", () => {
    expectType<FileLike>(new NodeFetchFile([], "test.txt"))
  })
})
