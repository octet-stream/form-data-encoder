import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {Blob, File} from "formdata-node"

import type {FileLike} from "#lib/types/FileLike.ts"
import {isFile} from "#lib/utils/isFile.ts"

suite("File checks", () => {
  test("Returns true for a File", () => {
    const file = new File(["Content"], "name.txt")

    assert.ok(isFile(file))
  })

  test("Returns true for a class that implements File", () => {
    class MyFile implements FileLike {
      name = ""

      type = ""

      size = 0

      lastModified = Date.now()

      async *stream(): AsyncIterable<Uint8Array> {
        yield new Uint8Array(0)
      }

      get [Symbol.toStringTag](): string {
        return "File"
      }
    }

    assert.ok(isFile(new MyFile()))
  })

  test("Returns true for a file-shaped object", () => {
    const object = {
      name: "",

      type: "",

      size: 0,

      lastModified: Date.now(),

      async *stream(): AsyncGenerator<Uint8Array> {
        yield new Uint8Array(0)
      },

      get [Symbol.toStringTag](): string {
        return "File"
      }
    }

    assert.ok(isFile(object))
  })

  test("Returns false for null", () => {
    assert.equal(isFile(null), false)
  })

  test("Returns false for undefined", () => {
    assert.equal(isFile(undefined), false)
  })

  test("Returns false for non-File object", () => {
    assert.equal(isFile(new Map()), false)
  })

  test("Returns false for Blob", () => {
    const blob = new Blob(["Content"], {type: "text/plain"})

    assert.equal(isFile(blob), false)
  })
})
