import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {createBoundary} from "#lib/utils/createBoundary.ts"

suite("Boundary generator", () => {
  test("Returns a string", () => {
    const result = createBoundary()

    assert.equal(typeof result, "string")
  })

  test("Returns a string that passes regex of valid range", () => {
    const result = createBoundary()

    assert.match(result, /^[a-zA-Z0-9'_-]+$/)
  })
})
