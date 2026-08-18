import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { chat, extractJson } from '@/lib/ai'
import { runFullExtraction, AgentDocRef } from '@/lib/extraction'
import { artifactPath, artifactPublicUrl } from '@/lib/agent'
import { authenticate } from '@/lib/api-auth'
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

export const runtime = 'nodejs'
export const maxDuration = 300

const BRAND = {
  primary: '0F766E',
  accent: '0D9488',
  light: 'CCFBF1',
  text: '1F2937',
  muted: '6B7280',
  border: 'D1D5DB',
  amber: 'D97706',
  amberLight: 'FEF3C7',
}

interface TenderRequirement {
  id: string
  category: 'technical' | 'financial' | 'legal' | 'timeline' | 'compliance' | 'other'
  requirement: string
  detail: string
  sourcePage: string
  ourResponse: string
  complianceStatus: 'compliant' | 'partial' | 'non-compliant' | 'not-applicable'
  evidence: string[]
}

/**
 * Extract structured tender requirements from the tender documents.
 * Each requirement gets a category, detail, source page.
 */
async function extractRequirements(docContext: string): Promise<TenderRequirement[]> {
  const prompt = `You are analyzing a tender document. Extract ALL requirements, conditions, and specifications that bidders must meet.

Return ONLY a JSON array of requirement objects:
[
  {
    "category": "technical|financial|legal|timeline|compliance|other",
    "requirement": "short name/title of the requirement (e.g., 'Performance Bond')",
    "detail": "the full detail/value of this requirement as stated in the document",
    "sourcePage": "page number where this requirement is found"
  }
]

Rules:
- Extract EVERY requirement, condition, specification, and mandatory item.
- Categories: technical (specs, equipment, methodology), financial (bonds, prices, payment terms), legal (insurance, liability, jurisdiction), timeline (duration, milestones, validity), compliance (certifications, local content, standards), other.
- Always cite the source page.
- Use empty string "" if a field is not available — never fabricate.

Tender document context:
${docContext}`

  const response = await chat(
    [
      { role: 'system', content: 'You are a tender requirements extractor. Return ONLY a valid JSON array.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<any[]>(response)
  if (!Array.isArray(parsed)) return []

  return parsed.map((p, i): TenderRequirement => ({
    id: `REQ-${String(i + 1).padStart(3, '0')}`,
    category: (['technical', 'financial', 'legal', 'timeline', 'compliance', 'other'].includes(p.category)
      ? p.category
      : 'other') as TenderRequirement['category'],
    requirement: p.requirement || '',
    detail: p.detail || '',
    sourcePage: String(p.sourcePage || ''),
    ourResponse: '', // Will be generated next
    complianceStatus: 'compliant',
    evidence: [],
  }))
}

/**
 * For each requirement, generate our response/compliance statement
 * grounded in the applicant's supporting documents.
 */
async function generateComplianceResponses(
  requirements: TenderRequirement[],
  supportContext: string,
  applicantInfo: { name: string; address?: string; contact?: string; extraInstructions?: string }
): Promise<TenderRequirement[]> {
  // Batch generate responses for efficiency
  const reqList = requirements.map((r, i) => `${i + 1}. [${r.category}] ${r.requirement}: ${r.detail} (p.${r.sourcePage})`).join('\n')

  const prompt = `You are preparing a bid response document. For each tender requirement below, write our compliance response grounded in our company's supporting documents.

APPLICANT: ${applicantInfo.name}
${applicantInfo.address ? `ADDRESS: ${applicantInfo.address}` : ''}
${applicantInfo.contact ? `CONTACT: ${applicantInfo.contact}` : ''}
EXTRA INSTRUCTIONS: ${applicantInfo.extraInstructions || '(none)'}

TENDER REQUIREMENTS TO ADDRESS:
${reqList}

OUR SUPPORTING DOCUMENTS (company profile, certificates, past projects):
${supportContext}

Return ONLY a JSON array with the SAME length as the requirements list, in the SAME ORDER:
[
  {
    "ourResponse": "2-3 sentence response stating how we meet this requirement, citing our supporting docs",
    "complianceStatus": "compliant|partial|non-compliant|not-applicable",
    "evidence": ["supporting doc reference 1", "supporting doc reference 2"]
  }
]

Rules:
- Be specific and grounded in the supporting documents.
- If we don't have evidence for a requirement, set complianceStatus to "partial" or "non-compliant" and explain the gap.
- Cite page numbers from supporting docs when possible (e.g., "[Company Profile p.2]").
- Never fabricate evidence — if we don't have it, say so.`

  const response = await chat(
    [
      { role: 'system', content: 'You are a bid writer. Return ONLY a valid JSON array with the same length as the input.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<any[]>(response)
  if (!Array.isArray(parsed)) return requirements

  return requirements.map((req, i) => {
    const resp = parsed[i] || {}
    return {
      ...req,
      ourResponse: resp.ourResponse || '',
      complianceStatus: (['compliant', 'partial', 'non-compliant', 'not-applicable'].includes(resp.complianceStatus)
        ? resp.complianceStatus
        : 'compliant') as TenderRequirement['complianceStatus'],
      evidence: Array.isArray(resp.evidence) ? resp.evidence : [],
    }
  })
}

/**
 * Generate the DOCX with structured requirement compliance table.
 */
async function generateRequirementsDocx(
  requirements: TenderRequirement[],
  tenderTitle: string,
  tenderNumber: string,
  applicantName: string,
  outputPath: string
): Promise<string> {
  const sections: any[] = []

  // Cover page
  const coverChildren: any[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 2400, after: 240 },
      children: [new TextRun({ text: applicantName, bold: true, size: 56, color: BRAND.primary, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 480 },
      children: [new TextRun({ text: 'Tender Requirements Compliance Document', bold: true, size: 40, color: BRAND.text, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1200 },
      children: [new TextRun({ text: `For: ${tenderTitle}`, size: 22, color: BRAND.muted, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [new TextRun({ text: `Tender No: ${tenderNumber}`, size: 22, color: BRAND.text, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: `Date: ${new Date().toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' })}`, size: 22, color: BRAND.muted, font: 'Calibri' })],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ]
  sections.push({
    properties: { page: { margin: { top: convertInchesToTwip(1), right: convertInchesToTwip(1), bottom: convertInchesToTwip(1), left: convertInchesToTwip(1) } } },
    children: coverChildren,
  })

  // Body with requirement table
  const bodyChildren: any[] = []

  // Executive summary
  bodyChildren.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 180 },
      children: [new TextRun({ text: '1. Executive Summary', bold: true, color: BRAND.primary, font: 'Calibri' })],
    })
  )
  const compliant = requirements.filter((r) => r.complianceStatus === 'compliant').length
  const partial = requirements.filter((r) => r.complianceStatus === 'partial').length
  const nonCompliant = requirements.filter((r) => r.complianceStatus === 'non-compliant').length
  bodyChildren.push(
    new Paragraph({
      spacing: { after: 160, line: 312 },
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({
          text: `This document presents ${applicantName}'s compliance response to ${requirements.length} tender requirements for "${tenderTitle}" (Tender No: ${tenderNumber}). Of the ${requirements.length} requirements, we are fully compliant with ${compliant}, partially compliant with ${partial}, and non-compliant with ${nonCompliant}. Each requirement is addressed below with our response and supporting evidence.`,
          size: 22, color: BRAND.text, font: 'Calibri',
        }),
      ],
    })
  )

  // Compliance summary table
  bodyChildren.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 180 },
      children: [new TextRun({ text: '2. Compliance Summary', bold: true, color: BRAND.primary, font: 'Calibri' })],
    })
  )
  const summaryRows = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        sumCell('Status', true),
        sumCell('Count', true),
        sumCell('Percentage', true),
      ],
    }),
    new TableRow({ cantSplit: true, children: [sumCell('Compliant'), sumCell(String(compliant)), sumCell(`${Math.round((compliant / requirements.length) * 100)}%`)] }),
    new TableRow({ cantSplit: true, children: [sumCell('Partial'), sumCell(String(partial)), sumCell(`${Math.round((partial / requirements.length) * 100)}%`)] }),
    new TableRow({ cantSplit: true, children: [sumCell('Non-Compliant'), sumCell(String(nonCompliant)), sumCell(`${Math.round((nonCompliant / requirements.length) * 100)}%`)] }),
    new TableRow({ cantSplit: true, children: [sumCell('Total', true), sumCell(String(requirements.length), true), sumCell('100%', true)] }),
  ]
  bodyChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: summaryRows,
      borders: tableBorders(),
    })
  )
  bodyChildren.push(new Paragraph({ spacing: { after: 200 }, children: [] }))

  // Requirements table
  bodyChildren.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 180 },
      children: [new TextRun({ text: '3. Requirements Compliance Matrix', bold: true, color: BRAND.primary, font: 'Calibri' })],
    })
  )
  bodyChildren.push(
    new Paragraph({
      spacing: { after: 160 },
      children: [new TextRun({ text: 'The following table details each tender requirement, our response, and compliance status.', size: 20, color: BRAND.muted, font: 'Calibri', italics: true })],
    })
  )

  const reqHeaderRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      headerCell('ID'),
      headerCell('Category'),
      headerCell('Requirement'),
      headerCell('Detail'),
      headerCell('Our Response'),
      headerCell('Status'),
      headerCell('Page'),
    ],
  })

  const reqDataRows = requirements.map((r) => {
    const statusColor = r.complianceStatus === 'compliant' ? '059669' : r.complianceStatus === 'partial' ? 'D97706' : 'DC2626'
    return new TableRow({
      cantSplit: true,
      children: [
        dataCell(r.id, true),
        dataCell(r.category, false, true),
        dataCell(r.requirement, true),
        dataCell(r.detail),
        dataCell(r.ourResponse),
        new TableCell({
          margins: { top: 60, bottom: 60, left: 120, right: 120 },
          children: [new Paragraph({ children: [new TextRun({ text: r.complianceStatus.toUpperCase(), bold: true, size: 16, color: statusColor, font: 'Calibri' })] })],
        }),
        dataCell(`p.${r.sourcePage}`, false, true),
      ],
    })
  })

  bodyChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [reqHeaderRow, ...reqDataRows],
      borders: tableBorders(),
    })
  )
  bodyChildren.push(new Paragraph({ spacing: { after: 200 }, children: [] }))

  // Evidence section
  bodyChildren.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 180 },
      children: [new TextRun({ text: '4. Supporting Evidence', bold: true, color: BRAND.primary, font: 'Calibri' })],
    })
  )
  const reqsWithEvidence = requirements.filter((r) => r.evidence.length > 0)
  if (reqsWithEvidence.length === 0) {
    bodyChildren.push(
      new Paragraph({
        children: [new TextRun({ text: 'No specific evidence references were identified. Please attach supporting documents separately.', size: 20, color: BRAND.muted, font: 'Calibri', italics: true })],
      })
    )
  } else {
    reqsWithEvidence.forEach((r) => {
      bodyChildren.push(
        new Paragraph({
          spacing: { before: 160, after: 80 },
          children: [new TextRun({ text: `${r.id}: ${r.requirement}`, bold: true, size: 22, color: BRAND.text, font: 'Calibri' })],
        })
      )
      r.evidence.forEach((ev) => {
        bodyChildren.push(
          new Paragraph({
            spacing: { after: 60 },
            bullet: { level: 0 },
            children: [new TextRun({ text: ev, size: 20, color: BRAND.text, font: 'Calibri' })],
          })
        )
      })
    })
  }

  // Gaps section
  const gaps = requirements.filter((r) => r.complianceStatus !== 'compliant')
  if (gaps.length > 0) {
    bodyChildren.push(new Paragraph({ children: [new PageBreak()] }))
    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 360, after: 180 },
        children: [new TextRun({ text: '5. Compliance Gaps & Mitigation', bold: true, color: BRAND.amber, font: 'Calibri' })],
      })
    )
    gaps.forEach((r) => {
      bodyChildren.push(
        new Paragraph({
          spacing: { before: 160, after: 80 },
          children: [new TextRun({ text: `${r.id}: ${r.requirement}`, bold: true, size: 22, color: BRAND.text, font: 'Calibri' })],
        })
      )
      bodyChildren.push(
        new Paragraph({
          spacing: { after: 160, line: 300 },
          alignment: AlignmentType.JUSTIFIED,
          children: [new TextRun({ text: `Status: ${r.complianceStatus}. Our response: ${r.ourResponse || '(no response provided)'}`, size: 20, color: BRAND.muted, font: 'Calibri', italics: true })],
        })
      )
    })
  }

  // Declaration
  bodyChildren.push(new Paragraph({ children: [new PageBreak()] }))
  bodyChildren.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 180 },
      children: [new TextRun({ text: '6. Declaration', bold: true, color: BRAND.primary, font: 'Calibri' })],
    })
  )
  bodyChildren.push(
    new Paragraph({
      spacing: { after: 160, line: 312 },
      alignment: AlignmentType.JUSTIFIED,
      children: [new TextRun({ text: `I, on behalf of ${applicantName}, hereby declare that the information provided in this compliance document is true and accurate to the best of my knowledge. I understand that any misrepresentation may result in disqualification from this tender process.`, size: 22, color: BRAND.text, font: 'Calibri' })],
    })
  )
  bodyChildren.push(new Paragraph({ spacing: { before: 600 }, children: [] }))
  bodyChildren.push(
    new Paragraph({
      spacing: { after: 80 },
      children: [new TextRun({ text: 'Signature: ____________________________', size: 22, color: BRAND.text, font: 'Calibri' })],
    })
  )
  bodyChildren.push(
    new Paragraph({
      spacing: { after: 80 },
      children: [new TextRun({ text: `Name: ${applicantName}`, size: 22, color: BRAND.text, font: 'Calibri' })],
    })
  )
  bodyChildren.push(
    new Paragraph({
      children: [new TextRun({ text: 'Date: ____________________________', size: 22, color: BRAND.text, font: 'Calibri' })],
    })
  )

  sections.push({
    properties: { page: { margin: { top: convertInchesToTwip(1), right: convertInchesToTwip(1), bottom: convertInchesToTwip(1), left: convertInchesToTwip(1) } } },
    headers: {
      default: new Header({
        children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Requirements Compliance — ${tenderTitle}`, size: 18, color: BRAND.muted, font: 'Calibri', italics: true })] })],
      }),
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Page ', size: 18, color: BRAND.muted, font: 'Calibri' }), new TextRun({ children: [PageNumber.CURRENT], size: 18, color: BRAND.muted, font: 'Calibri' }), new TextRun({ text: ' of ', size: 18, color: BRAND.muted, font: 'Calibri' }), new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: BRAND.muted, font: 'Calibri' })] })],
      }),
    },
    children: bodyChildren,
  })

  const doc = new Document({
    creator: 'TenderMind AI',
    title: `Requirements Compliance — ${tenderTitle}`,
    description: `Tender requirements compliance document prepared by ${applicantName}`,
    sections,
    numbering: {
      config: [
        {
          reference: 'default-bullet',
          levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: convertInchesToTwip(0.5), hanging: convertInchesToTwip(0.25) } } } }],
        },
      ],
    },
  })

  const dir = path.dirname(outputPath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  const buffer = await Packer.toBuffer(doc)
  fs.writeFileSync(outputPath, buffer)
  return outputPath
}

// Helper functions for table cells
function headerCell(text: string): TableCell {
  return new TableCell({
    shading: { type: ShadingType.CLEAR, fill: BRAND.primary, color: 'auto' },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: true, color: 'FFFFFF', size: 18, font: 'Calibri' })] })],
  })
}

function dataCell(text: string, bold = false, small = false): TableCell {
  return new TableCell({
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    children: [new Paragraph({ children: [new TextRun({ text, bold, size: small ? 16 : 18, color: BRAND.text, font: 'Calibri' })] })],
  })
}

function sumCell(text: string, bold = false): TableCell {
  return new TableCell({
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    children: [new Paragraph({ children: [new TextRun({ text, bold, size: 20, color: BRAND.text, font: 'Calibri' })] })],
  })
}

function tableBorders() {
  return {
    top: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
    left: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
    right: { style: BorderStyle.SINGLE, size: 4, color: BRAND.border },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: BRAND.border },
    insideVertical: { style: BorderStyle.SINGLE, size: 2, color: BRAND.border },
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const { id: sessionId } = await params
  const session = await db.session.findUnique({
    where: { id: sessionId },
    include: { documents: { where: { status: 'indexed' } }, analyses: { orderBy: { createdAt: 'desc' }, take: 5 } },
  })
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  const applicantName = body.applicantName || 'Applicant'
  const applicantAddress = body.applicantAddress
  const applicantContact = body.applicantContact
  const extraInstructions = body.extraInstructions

  // Find tender docs and support docs
  const tenderDocs = session.documents.filter((d) => ['tender', 'submission'].includes(d.category))
  const supportDocs = session.documents.filter((d) => !['tender', 'submission'].includes(d.category))

  if (!tenderDocs.length) {
    return NextResponse.json({ error: 'No tender documents found. Upload a tender document first.' }, { status: 400 })
  }

  try {
    // Build tender document context
    const tenderContext = tenderDocs
      .map((d) => {
        const pages = JSON.parse(d.pageTexts || '[]')
        return `=== ${d.filename} ===\n${pages.map((p: any) => `[p.${p.page}] ${p.text}`).join('\n')}`
      })
      .join('\n\n')

    // Extract requirements
    let requirements = await extractRequirements(tenderContext)

    // Build support docs context
    const supportContext = supportDocs.length > 0
      ? supportDocs.map((d) => {
          const pages = JSON.parse(d.pageTexts || '[]')
          return `=== ${d.filename} ===\n${pages.map((p: any) => `[p.${p.page}] ${p.text.slice(0, 2000)}`).join('\n')}`
        }).join('\n\n')
      : '(No supporting documents provided)'

    // Generate compliance responses
    requirements = await generateComplianceResponses(requirements, supportContext, {
      name: applicantName,
      address: applicantAddress,
      contact: applicantContact,
      extraInstructions,
    })

    // Get tender metadata (use latest analysis if available)
    const tenderAnalysis = session.analyses.find((a) => a.type === 'tender_review')
    let tenderTitle = session.title
    let tenderNumber = ''
    if (tenderAnalysis) {
      try {
        const data = JSON.parse(tenderAnalysis.content)
        tenderTitle = data.tenderTitle || data.tenderInfo?.title?.value || data.tenderInfo?.title || session.title
        tenderNumber = data.tenderInfo?.tenderNumber?.value || data.tenderInfo?.tenderNumber || ''
      } catch {}
    }

    // Generate DOCX
    const docFilename = `requirements_compliance_${Date.now()}.docx`
    const docPath = artifactPath(sessionId, docFilename)
    await generateRequirementsDocx(requirements, tenderTitle, tenderNumber, applicantName, docPath)

    // Save artifact
    const artifact = await db.artifact.create({
      data: {
        sessionId,
        type: 'docx',
        title: `Requirements Compliance — ${tenderTitle}`,
        filename: docFilename,
        filepath: docPath,
        meta: JSON.stringify({
          applicantName,
          tenderTitle,
          requirementsCount: requirements.length,
          compliant: requirements.filter((r) => r.complianceStatus === 'compliant').length,
          partial: requirements.filter((r) => r.complianceStatus === 'partial').length,
          nonCompliant: requirements.filter((r) => r.complianceStatus === 'non-compliant').length,
        }),
      },
    })

    return NextResponse.json({
      artifact,
      requirements,
      summary: {
        total: requirements.length,
        compliant: requirements.filter((r) => r.complianceStatus === 'compliant').length,
        partial: requirements.filter((r) => r.complianceStatus === 'partial').length,
        nonCompliant: requirements.filter((r) => r.complianceStatus === 'non-compliant').length,
      },
      downloadUrl: artifactPublicUrl(sessionId, docFilename),
    })
  } catch (e: any) {
    console.error('Prepare doc error:', e)
    return NextResponse.json({ error: e?.message || 'Preparation failed' }, { status: 500 })
  }
}
