import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {stub} from "sinon"
import {ReadableStream} from "web-streams-polyfill"

import {
  clonePart,
  getStreamIterator,
  MAX_CHUNK_SIZE
} from "#lib/utils/consume.ts"
import {isAsyncIterable} from "#lib/utils/isAsyncIterable.ts"

suite("Form chunking", () => {
  test("Copies the whole value if the size is less <= MAX_CHUNK_SIZE", () => {
    const view = new Uint8Array(MAX_CHUNK_SIZE)
    const chunks = Array.from(clonePart(view))

    assert.equal(Buffer.concat(chunks).byteLength, view.byteLength)
    assert.equal(chunks[0], view, "Value must be the same object")
    assert.equal(chunks.length, 1)
  })

  test("Splits value evenly if the size is MAX_CHUNK_SIZE * multiplier", () => {
    const multiplier = 2
    const view = new Uint8Array(MAX_CHUNK_SIZE * multiplier)
    const chunks = Array.from(clonePart(view))

    assert.ok(chunks.every(ch => ch.byteLength === MAX_CHUNK_SIZE))
    assert.equal(chunks.length, multiplier)
  })

  test("The size of the last chunk can be < MAX_CHUNK_SIZE", () => {
    const expected = 256

    const view = new Uint8Array(MAX_CHUNK_SIZE * 2 + expected)
    const chunks = Array.from(clonePart(view))

    assert.equal(chunks.length, 3)
    assert.equal(chunks[chunks.length - 1].byteLength, expected)
    assert.ok(chunks.slice(0, -1).every(ch => ch.byteLength === MAX_CHUNK_SIZE))
  })
})

suite("Stream iterator helpers", () => {
  test("Returns async iterable for streams w/ Symbol.asyncIterator", () => {
    const stream = new ReadableStream()

    assert.ok(isAsyncIterable(getStreamIterator(stream)))
  })

  test("Iterates over given stream", async () => {
    const expected = "Some text"

    const stream = new ReadableStream({
      pull(controller) {
        controller.enqueue(new TextEncoder().encode(expected))
        controller.close()
      }
    })

    let actual = ""
    const decoder = new TextDecoder()
    for await (const chunk of getStreamIterator(stream)) {
      actual += decoder.decode(chunk, {stream: true})
    }

    actual += decoder.decode()

    assert.equal(actual, expected)
  })

  test("Returns async iterable for streams w/o Symbol.asyncIterator", () => {
    const stream = new ReadableStream()

    stub(stream, Symbol.asyncIterator).get(() => undefined)

    assert.equal(getStreamIterator(stream) instanceof ReadableStream, false)
  })

  test("Iterates over the stream using fallback", async () => {
    const expected = "Some text"

    const stream = new ReadableStream({
      pull(controller) {
        controller.enqueue(new TextEncoder().encode(expected))
        controller.close()
      }
    })

    stub(stream, Symbol.asyncIterator).get(() => undefined)

    let actual = ""
    const decoder = new TextDecoder()
    for await (const chunk of getStreamIterator(stream)) {
      actual += decoder.decode(chunk, {stream: true})
    }

    actual += decoder.decode()

    assert.equal(actual, expected)
  })

  test("Throws TypeError for unsupported data sources", () => {
    // @ts-expect-error
    const trap = () => getStreamIterator({})

    assert.throws(trap, (error: TypeError) => {
      assert.ok(error instanceof TypeError)
      assert.equal(
        error.message,

        "Unsupported data source: Expected either " +
          "ReadableStream or async iterable."
      )

      return true
    })
  })
})
