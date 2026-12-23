import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {stub} from "sinon"
import {ReadableStream} from "web-streams-polyfill"

import {getStreamIterator} from "#lib/utils/getStreamIterator.ts"
import {isAsyncIterable} from "#lib/utils/isAsyncIterable.ts"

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
