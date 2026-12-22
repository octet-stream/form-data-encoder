import assert from "node:assert/strict"
import {test} from "node:test"

import {escapeName} from "#lib/utils/escapeName.ts"

const CR = "%0D"
const LF = "%0A"
const Q = "%22"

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
