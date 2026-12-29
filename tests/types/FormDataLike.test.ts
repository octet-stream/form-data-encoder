import {suite, test} from "node:test"

import {FormData as FormDataNode} from "formdata-node"
import {FormData as NodeFetchFormData} from "node-fetch"
import {expectType} from "ts-expect"
import {FormData as UndiciFormData} from "undici"

import type {FormDataLike} from "#lib/types/FormDataLike.ts"

suite("Types for FormData-like objects", () => {
  test("FormData is assignable to FormDataLike", () => {
    expectType<FormDataLike>(new FormData())
  })

  test("FormData from formdata-node is assignable to FormDataLike", () => {
    expectType<FormDataLike>(new FormDataNode())
  })

  test("FormData from undici is assignable to FormDataLike", () => {
    expectType<FormDataLike>(new UndiciFormData())
  })

  test("FormData from node-fetch is assignable to FormDataLike", () => {
    expectType<FormDataLike>(new NodeFetchFormData())
  })
})
