import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {normalizeValue} from "#lib/utils/normalizeValue.ts"

const expected = "\r\nFirst line.\r\nSecond line.\r\nThird line.\r\n"

suite("Form values normalization", () => {
  test("Replaces all CR not followed by LF with CRLF", () => {
    const actual = normalizeValue("\rFirst line.\rSecond line.\rThird line.\r")

    assert.equal(actual, expected)
  })

  test("Replaces all LF not predicessed by CR with CRLF", () => {
    const actual = normalizeValue("\nFirst line.\nSecond line.\nThird line.\n")

    assert.equal(actual, expected)
  })

  test("Replaces all CR or LF characters in a string", () => {
    const actual = normalizeValue("\rFirst line.\nSecond line.\rThird line.\n")

    assert.equal(actual, expected)
  })

  test("Keeps all CRLF without changes", () => {
    const actual = normalizeValue(expected)

    assert.equal(actual, expected)
  })
})
