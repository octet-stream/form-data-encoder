import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {FormData} from "formdata-node"

import type {FormDataEntryValue, FormDataLike} from "#lib/types/FormDataLike.ts"
import {isFormData} from "#lib/utils/isFormData.ts"

suite("FormData checks", () => {
  test("Returns true for spec-compatible FormData instance", () => {
    assert.equal(isFormData(new FormData()), true)
  })

  test("Returns true for a class that implements minimal FormData", () => {
    class MyFormData implements FormDataLike {
      append(): void {}

      getAll(): FormDataEntryValue[] {
        return []
      }

      *entries(): Generator<[string, FormDataEntryValue]> {
        yield ["name", "value"]
      }

      [Symbol.iterator]() {
        return this.entries()
      }

      get [Symbol.toStringTag](): string {
        return "FormData"
      }
    }

    assert.equal(isFormData(new MyFormData()), true)
  })

  test("Returns true for FormData-shaped object", () => {
    const object = {
      append(): void {},

      getAll(): FormDataEntryValue[] {
        return []
      },

      *entries(): Generator<[string, FormDataEntryValue]> {
        yield ["name", "value"]
      },

      [Symbol.iterator]() {
        return this.entries()
      },

      get [Symbol.toStringTag](): string {
        return "FormData"
      }
    }

    assert.equal(isFormData(object), true)
  })

  test("Returns false for null", () => {
    assert.equal(isFormData(null), false)
  })

  test("Returns false for undefined", () => {
    assert.equal(isFormData(undefined), false)
  })

  test("Returns false for non-FormData object", () => {
    assert.equal(isFormData(new Map()), false)
  })
})
