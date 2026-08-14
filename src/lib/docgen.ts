import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
  PageBreak,
  Header,
  Footer,
  PageNumber,
  LevelFormat,
  convertInchesToTwip,
} from 'docx'
import fs from 'fs'
import path from 'path'

export interface DocSection {
  heading?: string
  level?: (typeof HeadingLevel)[keyof typeof HeadingLevel]
  paragraphs?: string[]
  bullets?: string[]
  table?: {
    headers: string[]
    rows: string[][]
  }
  pageBreakBefore?: boolean
}

export interface ApplicationDocData {
  title: string
  subtitle?: string
  applicantName?: string
  applicantAddress?: string
  applicantContact?: string
  tenderTitle: string
  tenderNumber: string
  date: string
  sections: DocSection[]
}

const BRAND = {
  primary: '0F766E', // teal-700
  accent: '0D9488', // teal-600
  light: 'CCFBF1', // teal-100
  text: '1F2937', // gray-800
  muted: '6B7280', // gray-500
  border: 'D1D5DB', // gray-300
}

/**
 * Generate a professional application/bid document as DOCX.
 */
export async function generateApplicationDoc(
  data: ApplicationDocData,
  outputPath: string
): Promise<string> {
  const sections: any[] = []

  // Cover page
  const coverChildren: any[] = []
  coverChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 2400, after: 240 },
      children: [
        new TextRun({
          text: data.applicantName || 'Application',
          bold: true,
          size: 56,
          color: BRAND.primary,
          font: 'Calibri',
        }),
      ],
    })
  )
  coverChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 480 },
      children: [
        new TextRun({
          text: data.title,
          bold: true,
          size: 40,
          color: BRAND.text,
          font: 'Calibri',
        }),
      ],
    })
  )
  if (data.subtitle) {
    coverChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 480 },
        children: [
          new TextRun({
            text: data.subtitle,
            italics: true,
            size: 24,
            color: BRAND.muted,
            font: 'Calibri',
          }),
        ],
      })
    )
  }
  // Info block
  coverChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1200, after: 120 },
      children: [
        new TextRun({
          text: `Tender: ${data.tenderTitle}`,
          size: 22,
          color: BRAND.text,
          font: 'Calibri',
        }),
      ],
    })
  )
  coverChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: `Tender No: ${data.tenderNumber}`,
          size: 22,
          color: BRAND.text,
          font: 'Calibri',
        }),
      ],
    })
  )
  coverChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: `Date: ${data.date}`,
          size: 22,
          color: BRAND.muted,
          font: 'Calibri',
        }),
      ],
    })
  )
  if (data.applicantAddress) {
    coverChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: data.applicantAddress,
            size: 20,
            color: BRAND.muted,
            font: 'Calibri',
          }),
        ],
      })
    )
  }
  if (data.applicantContact) {
    coverChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: data.applicantContact,
            size: 20,
            color: BRAND.muted,
            font: 'Calibri',
          }),
        ],
      })
    )
  }
  coverChildren.push(
    new Paragraph({ children: [new PageBreak()] })
  )
  sections.push({
    properties: {
      page: {
        margin: {
          top: convertInchesToTwip(1),
          right: convertInchesToTwip(1),
          bottom: convertInchesToTwip(1),
          left: convertInchesToTwip(1),
        },
      },
    },
    children: coverChildren,
  })

  // Body sections with header/footer
  const bodyChildren: any[] = []
  for (const sec of data.sections) {
    if (sec.pageBreakBefore) {
      bodyChildren.push(new Paragraph({ children: [new PageBreak()] }))
    }
    if (sec.heading) {
      bodyChildren.push(
        new Paragraph({
          heading: sec.level || HeadingLevel.HEADING_1,
          spacing: { before: 360, after: 180 },
          children: [
            new TextRun({
              text: sec.heading,
              bold: true,
              color: BRAND.primary,
              font: 'Calibri',
            }),
          ],
        })
      )
    }
    if (sec.paragraphs) {
      for (const p of sec.paragraphs) {
        bodyChildren.push(
          new Paragraph({
            spacing: { after: 160, line: 312 },
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({ text: p, size: 22, color: BRAND.text, font: 'Calibri' }),
            ],
          })
        )
      }
    }
    if (sec.bullets) {
      for (const b of sec.bullets) {
        bodyChildren.push(
          new Paragraph({
            spacing: { after: 80, line: 300 },
            bullet: { level: 0 },
            children: [
              new TextRun({ text: b, size: 22, color: BRAND.text, font: 'Calibri' }),
            ],
          })
        )
      }
    }
    if (sec.table) {
      const headerCells = sec.table.headers.map(
        (h) =>
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: BRAND.primary, color: 'auto' },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: h,
                    bold: true,
                    color: 'FFFFFF',
                    size: 20,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          })
      )
      const headerRow = new TableRow({
        children: headerCells,
        tableHeader: true,
        cantSplit: true,
      })
      const dataRows = sec.table.rows.map(
        (row) =>
          new TableRow({
            cantSplit: true,
            children: row.map(
              (cell) =>
                new TableCell({
                  margins: { top: 60, bottom: 60, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: cell, size: 20, color: BRAND.text, font: 'Calibri' }),
                      ],
                    }),
                  ],
                })
            ),
          })
      )
      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...dataRows],
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
            left: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
            right: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
            insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: BRAND.border },
            insideVertical: { style: BorderStyle.SINGLE, size: 2, color: BRAND.border },
          },
        })
      )
      bodyChildren.push(new Paragraph({ spacing: { after: 200 }, children: [] }))
    }
  }

  sections.push({
    properties: {
      page: {
        margin: {
          top: convertInchesToTwip(1),
          right: convertInchesToTwip(1),
          bottom: convertInchesToTwip(1),
          left: convertInchesToTwip(1),
        },
      },
    },
    headers: {
      default: new Header({
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: data.title,
                size: 18,
                color: BRAND.muted,
                font: 'Calibri',
                italics: true,
              }),
            ],
          }),
        ],
      }),
    },
    footers: {
      default: new Footer({
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'Page ',
                size: 18,
                color: BRAND.muted,
                font: 'Calibri',
              }),
              new TextRun({ children: [PageNumber.CURRENT], size: 18, color: BRAND.muted, font: 'Calibri' }),
              new TextRun({
                text: ' of ',
                size: 18,
                color: BRAND.muted,
                font: 'Calibri',
              }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: BRAND.muted, font: 'Calibri' }),
            ],
          }),
        ],
      }),
    },
    children: bodyChildren,
  })

  const doc = new Document({
    creator: 'TenderMind AI',
    title: data.title,
    description: `Application document for ${data.tenderTitle}`,
    sections,
    numbering: {
      config: [
        {
          reference: 'default-bullet',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '•',
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: convertInchesToTwip(0.5), hanging: convertInchesToTwip(0.25) },
                },
              },
            },
          ],
        },
      ],
    },
  })

  // Ensure dir exists
  const dir = path.dirname(outputPath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

  const buffer = await Packer.toBuffer(doc)
  fs.writeFileSync(outputPath, buffer)
  return outputPath
}
