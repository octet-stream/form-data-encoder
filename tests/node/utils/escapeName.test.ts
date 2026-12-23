import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {CR, escapeName, LF, Q} from "#lib/utils/escapeName.ts"

suite("Escape entry name", () => {
  test("Escapes all the CRs in the name", () => {
    assert.equal(escapeName("\rna\rme\r"), `${CR}na${CR}me${CR}`)
  })

  test("Keeps escaped CR as is", () => {
    const expected = `name${CR}`

    assert.equal(escapeName(expected), expected)
  })

  test("Escapes all the LFs in the name", () => {
    assert.equal(escapeName("nam\ne\n"), `nam${LF}e${LF}`)
  })

  test("Keeps escaped LF as is", () => {
    const expected = `name${LF}`

    assert.equal(escapeName(expected), expected)
  })

  test("Escapes all double quotes in the name", () => {
    assert.equal(escapeName('"name"'), `${Q}name${Q}`)
  })
})
