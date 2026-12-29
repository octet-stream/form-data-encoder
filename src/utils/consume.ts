/*! Based on fetch-blob. MIT License. Jimmy Wärting <https://jimmy.warting.se/opensource> & David Frank */

import type {FormDataBytes} from "../FormDataEncoder.ts"
import type {FileLike} from "../types/FileLike.ts"
import {isAsyncIterable} from "./isAsyncIterable.ts"
import {isReadableStreamFallback} from "./isReadableStreamFallback.ts"

export const MAX_CHUNK_SIZE = 65536 // 64 KiB (same size chrome slice theirs blob into Uint8array's)

export function* clonePart(
  value: FormDataBytes
): Generator<FormDataBytes, void, undefined> {
  if (value.byteLength <= MAX_CHUNK_SIZE) {
    yield value

    return
  }

  let offset = 0
  while (offset < value.byteLength) {
    const size = Math.min(value.byteLength - offset, MAX_CHUNK_SIZE)
    const buffer = value.buffer.slice(offset, offset + size)

    offset += buffer.byteLength

    yield new Uint8Array(buffer)
  }
}

/**
 * Reads from ReadableStream using its `reader`.
 * Useful if ReadableStream has no `Symbol.asyncIterator` exposed.
 *
 * @internal
 */
export async function* readStream(
  stream: ReadableStream<FormDataBytes>
): AsyncGenerator<FormDataBytes, void, undefined> {
  const reader = stream.getReader()

  while (true) {
    const {done, value} = await reader.read()

    if (done) {
      break
    }

    yield value
  }
}

/**
 * Iterates over given iterable source and normalizes chunks with `clonePart`
 *
 * @internal
 */
export async function* chunkStream(
  stream: AsyncIterable<FormDataBytes>
): AsyncGenerator<FormDataBytes, void, undefined> {
  for await (const value of stream) {
    yield* clonePart(value)
  }
}

/**
 * Turns ReadableStream into async iterable when the `Symbol.asyncIterable` is not implemented on given stream.
 *
 * @param source A `ReadableStream` to create async iterator for
 *
 * @internal
 */
export const getStreamIterator = (
  source: ReadableStream<FormDataBytes> | AsyncIterable<FormDataBytes>
): AsyncGenerator<FormDataBytes, void, undefined> => {
  if (isAsyncIterable(source)) {
    return chunkStream(source)
  }

  if (isReadableStreamFallback(source)) {
    return chunkStream(readStream(source))
  }

  // Throw an error otherwise (for example, in case if encountered Node.js Readable stream without Symbol.asyncIterator method)
  throw new TypeError(
    "Unsupported data source: Expected either ReadableStream or async iterable."
  )
}

/**
 * Creates an iterator allowing to go through form-data parts and consume their content
 *
 * @param parts multipart-encoded form-data parts from `FormDataEncoder` class
 */
export async function* consumeFormParts(
  parts: IterableIterator<FormDataBytes | FileLike>,
  clone = false
): AsyncGenerator<FormDataBytes, void, undefined> {
  for (const part of parts) {
    if (ArrayBuffer.isView(part)) {
      if (clone) {
        yield* clonePart(part)
      } else {
        yield part
      }
    } else {
      yield* getStreamIterator(part.stream())
    }
  }
}
