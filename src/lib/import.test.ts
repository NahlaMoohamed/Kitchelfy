import { readFileSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'
import { readDate, readItems, type ReadFile } from './import.ts'
import { readCsv, readSheet, type Cell } from './sheet.ts'

const day = '2026-12-30'
const read = (...rows: Cell[][]) => readItems(rows, day) as ReadFile

test('the templates have a place for every column', () => {
  for (const language of ['en', 'ar']) {
    const rows = readSheet(new Uint8Array(readFileSync(`public/pantry-${language}.xlsx`)))
    expect(rows[0]).toHaveLength(9)
    expect(readItems(rows)).toBe('import.empty')
    const row = ['Rice', 2, 'kg', '', 46_500, 'Cupboard', 12.5, 'Lulu', 46_000]
    expect(read(rows[0]!, row)).toEqual({
      problems: [],
      unused: [],
      items: [
        {
          name: 'Rice', quantity: 2, unit: 'kg', category: null, location: 'Cupboard',
          expiry_date: '2027-04-23', price_aed: 12.5, store: 'Lulu', purchased_on: '2025-12-09',
        },
      ],
    })
  }
})

test('people can use their own list', () => {
  const file = read(
    ['My kitchen'],
    ['Product', 'Qty', 'Expiry date', 'Price', 'Brand'],
    ['Milk', '1.5 litres', '05/01/2027', 'AED 1,200.50', 'X'],
    ['بيض', '٦ حبات', '', '', ''],
    ['', '', '', '', ''],
    ['Tea', '', '', '', ''],
  )
  expect(file.unused).toEqual(['Brand'])
  expect(file.problems).toEqual([])
  expect(file.items).toMatchObject([
    { name: 'Milk', quantity: 1.5, unit: 'l', expiry_date: '2027-01-05', price_aed: 1200.5, purchased_on: day },
    { name: 'بيض', quantity: 6, unit: 'piece', purchased_on: null },
    { name: 'Tea', quantity: 1, unit: 'piece' },
  ])
})

test('rows with a problem are listed with their row number', () => {
  const file = read(
    ['Name', 'Quantity', 'Unit', 'Expires on', 'Total price (AED)', 'Bought on'],
    ['', 1],
    ['A', 0],
    ['B', 1, 'spoonful'],
    ['C', 1, 'g', '31/02/2027'],
    ['D', 1, 'g', '', 'cheap'],
    ['E', 1, 'g', '', '', '2026-12-31'],
    ['F', 1, 'g'],
  )
  expect(file.items.map(({ name }) => name)).toEqual(['F'])
  expect(file.problems.map(({ row, problem }) => `${row} ${problem}`)).toEqual([
    '2 import.needsName', '3 item.badQuantity', '4 import.badUnit',
    '5 import.badDate', '6 item.badPrice', '7 import.future',
  ])
  expect(readItems([['Food'], ['Rice']])).toBe('import.noName')
  expect(readItems([['Name'], ...Array.from({ length: 1001 }, () => ['x'])])).toBe('import.tooMany')
})

test('dates have the day first', () => {
  expect(readDate('3/4/27')).toBe('2027-04-03')
  expect(readDate('2027-04-03')).toBe('2027-04-03')
  expect(readDate(46_022)).toBe('2025-12-31')
  expect(readDate('')).toBeNull()
  for (const bad of ['12/25/2026', 'soon', 2027, '2027-13-01']) expect(readDate(bad)).toBeUndefined()
})

test('CSV files from different programs', () => {
  expect(readCsv('Name;Note\r\n"Rice; long";"5"" pan"\r\n')).toEqual([['Name', 'Note'], ['Rice; long', '5" pan']])
  expect(readCsv('Name,Unit\n"a\nb",g')).toEqual([['Name', 'Unit'], ['a\nb', 'g']])
  // "اسم" as Excel on Windows saves it.
  expect(readSheet(new Uint8Array([0xc7, 0xd3, 0xe3]))).toEqual([['اسم']])
  expect(() => readSheet(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0]))).toThrow()
})

test('Excel files: hidden sheets, gaps, styled text and dates from 1904', () => {
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
  const file = zipSync({
    'xl/workbook.xml': strToU8(
      `<workbook ${ns}><workbookPr date1904="1"/><sheets><sheet name="a" state="hidden" r:id="r1"/><sheet name="b" r:id="r2"/></sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
    ),
    'xl/sharedStrings.xml': strToU8(`<sst ${ns}><si><r><t>Na</t></r><r><t>me</t></r></si></sst>`),
    'xl/worksheets/sheet2.xml': strToU8(
      `<worksheet ${ns}><sheetData><row r="2"><c r="B2" t="s"><v>0</v></c><c r="D2" t="inlineStr"><is><t>Note</t></is></c></row><row r="3"><c r="B3"><v>44560</v></c></row></sheetData></worksheet>`,
    ),
  })
  expect(readSheet(file)).toEqual([[], ['', 'Name', '', 'Note'], ['', 46_022]])
  expect(() => readSheet(zipSync({ 'a.txt': strToU8('x') }))).toThrow()
})
