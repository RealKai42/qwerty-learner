import { attributeOf, scanXml } from '@/pages/ImportDict/scanXml'
import { expect, test } from '@playwright/test'

/** The names and texts of the elements "v" in the order in which they end, and the attributes "r" of all. */
async function read(xml: string) {
  const seen: string[] = []
  await scanXml(xml, {
    open: (name, attributes) => {
      const r = attributeOf(attributes, 'r')
      if (r !== undefined) seen.push(`${name}@${r}`)
      return name === 'v'
    },
    close: (name, text) => {
      if (name === 'v') seen.push(text)
    },
  })
  return seen
}

test('names with a prefix, empty elements, and quotes of both kinds with a ">" in them', async () => {
  const xml = `\ufeff<?xml version="1.0"?>\n<x:a xmlns:x="u"><!-- <v>no</v> --><x:c  r = "a>b/" s='"'/><c s="1" r='&lt;&#65;&#x42;"'><x:v>1</x:v ></c><v/></x:a>\n`
  expect(await read(xml)).toEqual(['c@a>b/', 'c@<AB"', '1', ''])
  // "spr" is not "r".
  expect(attributeOf(' spr="1" x:r="2"', 'r')).toBeUndefined()
})

test('the text of an element', async () => {
  expect(await read('<a><v> a &amp;lt; b&#10;c </v><v><![CDATA[<b>&amp;]]> d</v><v>\u0001x\r\ny &unknown; &#x110000;</v></a>')).toEqual([
    ' a &lt; b\nc ',
    '<b>&amp; d',
    'x\ny &unknown; &#x110000;',
  ])
})

test('what is no complete XML is refused', async () => {
  const broken = [
    '',
    'text',
    '<a>',
    '<a><b></a></b>',
    '<a></a><a></a>',
    '<a',
    '<a r="></a>',
    '<a><!-- </a>',
    '<a><v><![CDATA[x</v></a>',
    '</a>',
    '<>x</>',
    '<!DOCTYPE a [<!ENTITY b "c">]><a/>',
  ]
  for (const xml of broken) await expect(read(xml), xml).rejects.toThrow()
})
