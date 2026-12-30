import { unzipSync, strFromU8 } from 'fflate'

/** A cell as it is in the file. Dates in Excel files are numbers. */
export type Cell = string | number

const MOST_BYTES = 5_000_000
const MOST_UNPACKED = 60_000_000

/** Reads the first sheet of an .xlsx file, or a .csv file. Throws when it is neither. */
export function readSheet(bytes: Uint8Array): Cell[][] {
  if (bytes.length > MOST_BYTES) throw new Error('too big')
  // Excel files are zip files, which start with PK.
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readExcel(bytes)
  // The older .xls format, and pictures and PDFs, have bytes that no text has.
  const text = decode(bytes)
  if (text.includes('\0')) throw new Error('not a table')
  return readCsv(text)
}

function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // What Excel uses for Arabic on Windows. English letters are the same in it.
    return new TextDecoder('windows-1256').decode(bytes)
  }
}

export function readCsv(text: string): string[][] {
  const firstLine = text.slice(0, text.search(/[\r\n]|$/))
  const count = (mark: string) => firstLine.split(mark).length
  const separator = [',', ';', '\t'].reduce((best, mark) => (count(mark) > count(best) ? mark : best))
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const letter = text[i]!
    if (quoted) {
      if (letter !== '"') cell += letter
      else if (text[i + 1] === '"') cell += text[++i]
      else quoted = false
    } else if (letter === '"' && cell === '') quoted = true
    else if (letter === separator) {
      row.push(cell)
      cell = ''
    } else if (letter === '\n' || letter === '\r') {
      if (letter === '\r' && text[i + 1] === '\n') i++
      rows.push([...row, cell])
      row = []
      cell = ''
    } else cell += letter
  }
  if (cell || row.length) rows.push([...row, cell])
  return rows
}

function readExcel(bytes: Uint8Array): Cell[][] {
  let unpacked = 0
  const files = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      const wanted = /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name)
      if (wanted) unpacked += originalSize
      if (unpacked > MOST_UNPACKED) throw new Error('too big')
      return wanted
    },
  })
  const xml = (name: string) => {
    const file = files[name]
    if (!file) return null
    const document = new DOMParser().parseFromString(strFromU8(file), 'text/xml')
    if (document.querySelector('parsererror')) throw new Error('broken file')
    return document
  }
  const all = (parent: Document | Element, tag: string) => [...parent.getElementsByTagNameNS('*', tag)]

  const workbook = xml('xl/workbook.xml')
  const links = xml('xl/_rels/workbook.xml.rels')
  if (!workbook || !links) throw new Error('not an Excel file')
  const sheet = all(workbook, 'sheet').find((one) => !one.getAttribute('state')?.includes('idden'))
  const link = [...(sheet?.attributes ?? [])].find((one) => one.localName === 'id')?.value
  const target = all(links, 'Relationship').find((one) => one.getAttribute('Id') === link)?.getAttribute('Target')
  const page = target && xml(target.startsWith('/') ? target.slice(1) : `xl/${target}`)
  if (!page) throw new Error('no sheet')

  // Text with several styles is in pieces. Reading aids for Japanese are not part of it.
  const textOf = (parent: Element) =>
    all(parent, 't')
      .filter((piece) => piece.parentElement?.localName !== 'rPh')
      .map((piece) => piece.textContent ?? '')
      .join('')
  const strings = xml('xl/sharedStrings.xml')
  const shared = strings ? all(strings, 'si').map(textOf) : []
  // Some Excel files from Macs count days from 1904 instead of 1900.
  const from1904 = /^(1|true)$/.test(all(workbook, 'workbookPr')[0]?.getAttribute('date1904') ?? '')

  const rows: Cell[][] = []
  for (const row of all(page, 'row')) {
    const cells: Cell[] = []
    let column = -1
    for (const cell of all(row, 'c')) {
      const letters = /^[A-Z]+/.exec(cell.getAttribute('r') ?? '')?.[0]
      column = letters ? [...letters].reduce((sum, one) => sum * 26 + one.charCodeAt(0) - 64, 0) - 1 : column + 1
      if (column > 200) break
      const value = all(cell, 'v')[0]?.textContent ?? ''
      const type = cell.getAttribute('t')
      if (type === 's') cells[column] = shared[Number(value)] ?? ''
      else if (type === 'inlineStr') cells[column] = textOf(cell)
      else if (type === 'e' || type === 'b') cells[column] = ''
      else if (type === 'd' || type === 'str') cells[column] = value
      else cells[column] = value === '' ? '' : Number(value)
    }
    // Empty rows are left out of the file, but count for the row number.
    const number = Number(row.getAttribute('r')) || rows.length + 1
    if (number > 20_000) break
    while (rows.length < number - 1) rows.push([])
    rows.push(Array.from(cells, (one) => one ?? ''))
  }
  return from1904 ? rows.map((row) => row.map((cell) => (typeof cell === 'number' && cell > 20_000 ? cell + 1462 : cell))) : rows
}
