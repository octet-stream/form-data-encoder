import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {chunk, MAX_CHUNK_SIZE} from "#lib/utils/chunk.ts"

suite("Form chunking", () => {
  test("Copies the whole value if the size is less <= MAX_CHUNK_SIZE", () => {
    const view = new Uint8Array(MAX_CHUNK_SIZE)
    const chunks = Array.from(chunk(view))

    assert.equal(Buffer.concat(chunks).byteLength, view.byteLength)
    assert.equal(chunks[0], view, "Value must be the same object")
    assert.equal(chunks.length, 1)
  })

  test("Splits value evenly if the size is MAX_CHUNK_SIZE * multiplier", () => {
    const multiplier = 2
    const view = new Uint8Array(MAX_CHUNK_SIZE * multiplier)
    const chunks = Array.from(chunk(view))

    assert.ok(chunks.every(ch => ch.byteLength === MAX_CHUNK_SIZE))
    assert.equal(chunks.length, multiplier)
  })

  test("The size of the last chunk can be < MAX_CHUNK_SIZE", () => {
    const expected = 256

    const view = new Uint8Array(MAX_CHUNK_SIZE * 2 + expected)
    const chunks = Array.from(chunk(view))

    assert.equal(chunks.length, 3)
    assert.equal(chunks[chunks.length - 1].byteLength, expected)
    assert.ok(chunks.slice(0, -1).every(ch => ch.byteLength === MAX_CHUNK_SIZE))
  })
})
