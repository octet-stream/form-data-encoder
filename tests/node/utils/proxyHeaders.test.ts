import assert from "node:assert/strict"
import {suite, test} from "node:test"

import {proxyHeaders} from "#lib/utils/proxyHeaders.ts"

suite("Headers proxies", () => {
  test("Properties can be accessed by their original name", () => {
    const object = proxyHeaders({"Content-Type": "application/json"})

    assert.equal(object["Content-Type"], "application/json")
  })

  test("Properties can be accessed by lowercased name", () => {
    const object = proxyHeaders({"Content-Type": "application/json"})

    assert.equal(object["content-type"], "application/json")
  })

  test("Returns undefined if property doesn't exists", () => {
    const object = proxyHeaders({"Content-Type": "text/plain"})

    // @ts-expect-error This property is not defined on purpose
    assert.equal(object.bar, undefined)
  })

  test("Lowercases properties can be recognized by the in operator", () => {
    const object = proxyHeaders({
      "Content-Type": "text/plain",
      "Content-Length": "42"
    })

    assert.equal("content-length" in object, true)
  })

  test("Original property name can be recognized by the in operator", () => {
    const object = proxyHeaders({
      "Content-Type": "text/plain",
      "Content-Length": "451"
    })

    assert.equal("Content-Length" in object, true)
  })

  test("The in operator will return false for non-existent properties", () => {
    const object = proxyHeaders({"Content-Type": "text/plain"})

    assert.equal("bar" in object, false)
  })
})
