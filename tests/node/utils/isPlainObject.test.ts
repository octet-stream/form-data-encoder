import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {isPlainObject} from "#lib/utils/isPlainObject.ts"

suite("POJO checks", () => {
  test("Returns true when object literal given", () => {
    assert.equal(isPlainObject({}), true)
  })

  test("Returns true when Object.create(null) result given", () => {
    assert.equal(isPlainObject(Object.create(null)), true)
  })

  test("Returns false when array-like object given", () => {
    assert.equal(isPlainObject([]), false)
  })

  test("Returns false when any other non-plain object passed", () => {
    class Noop {}

    assert.equal(isPlainObject(new Map()), false)
    assert.equal(isPlainObject(new Noop()), false)
    assert.equal(isPlainObject(/[a-z0-9-_]+/i), false)
  })

  test("Returns false when scalar type given", () => {
    assert.equal(isPlainObject(null), false)
    assert.equal(isPlainObject(undefined), false)
    assert.equal(isPlainObject(true), false)
    assert.equal(isPlainObject(42), false)
    assert.equal(isPlainObject("noop"), false)
  })
})
