/**
 * pdfService.js
 * Client-side PDF generation using jsPDF + html2canvas.
 *
 * Exports:
 *   - downloadElementAsPDF(elementId, filename)
 *   - downloadStudentResultPDF(submission, questions, exam)
 *   - downloadViolationAuditPDF(violations, examTitle)
 */

import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// ---------------------------------------------------------------------------
// Core helper: render a DOM element to a PDF page and download it
// ---------------------------------------------------------------------------
export const downloadElementAsPDF = async (elementId, filename = 'report.pdf') => {
    const element = document.getElementById(elementId);
    if (!element) {
        console.error(`[pdfService] Element with id "${elementId}" not found.`);
        return;
    }

    try {
        const canvas = await html2canvas(element, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff',
        });

        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const imgW = pageW;
        const imgH = (canvas.height * imgW) / canvas.width;

        let posY = 0;
        while (posY < imgH) {
            if (posY > 0) pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, -posY, imgW, imgH);
            posY += pageH;
        }

        pdf.save(filename);
    } catch (err) {
        console.error('[pdfService] PDF generation failed:', err);
        throw err;
    }
};

// ---------------------------------------------------------------------------
// Grade color helper (matches UI)
// ---------------------------------------------------------------------------
const gradeColor = (g) => {
    if (!g) return [148, 163, 184];
    if (g === 'A+' || g === 'A') return [34, 197, 94];
    if (g === 'B+' || g === 'B') return [59, 130, 246];
    if (g === 'C+' || g === 'C') return [245, 158, 11];
    if (g === 'D') return [249, 115, 22];
    return [239, 68, 68];
};

const formatDate = (d) =>
    d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const formatTime = (s) => (s ? `${Math.floor(s / 60)}m ${s % 60}s` : '—');

// ---------------------------------------------------------------------------
// Student Result Card PDF
// ---------------------------------------------------------------------------
export const downloadStudentResultPDF = (submission, questions = []) => {
    if (!submission) return;

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const margin = 14;
    const contentW = W - margin * 2;
    let y = 20;

    const addPageIfNeeded = (requiredHeight = 20) => {
        if (y + requiredHeight > 270) {
            doc.addPage();
            y = 20;
        }
    };

    // Header bar
    doc.setFillColor(18, 18, 30);
    doc.rect(0, 0, W, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Online Exam & Proctoring System', margin, 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Student Result Card', W - margin, 12, { align: 'right' });

    y = 28;

    // Exam title
    doc.setTextColor(15, 15, 24);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(submission.examId?.title || 'Exam Result', margin, y);
    y += 7;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 120);
    doc.text(`Subject: ${submission.examId?.subject || '—'}  |  Submitted: ${formatDate(submission.submittedAt)}`, margin, y);
    y += 10;

    // Score banner
    const effectiveScore = submission.overriddenTotalScore ?? submission.totalScore;
    const effectivePct = submission.overriddenPercentage ?? submission.percentage ?? 0;
    const effectiveGrade = submission.overriddenGradeLetter || submission.gradeLetter || '—';
    const gc = gradeColor(effectiveGrade);

    doc.setFillColor(245, 245, 252);
    doc.roundedRect(margin, y, contentW, 28, 3, 3, 'F');
    doc.setFontSize(28);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(gc[0], gc[1], gc[2]);
    doc.text(`${effectivePct}%`, margin + 6, y + 19);
    doc.setFontSize(20);
    doc.text(`Grade ${effectiveGrade}`, margin + 45, y + 19);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 100);
    doc.text(`Score: ${effectiveScore} / ${submission.maxScore}`, margin + 100, y + 10);
    doc.text(`Time: ${formatTime(submission.timeSpent)}`, margin + 100, y + 18);
    doc.text(`Violations: ${(submission.tabSwitchCount || 0) + (submission.noFaceCount || 0) + (submission.fullscreenExitCount || 0)}`, margin + 100, y + 26);
    y += 36;

    // Pass/Fail
    const passingPct = submission.examId?.passingMarks && submission.maxScore
        ? Math.round((submission.examId.passingMarks / submission.maxScore) * 100)
        : 40;
    const passed = effectivePct >= passingPct;
    doc.setFillColor(passed ? 34 : 239, passed ? 197 : 68, passed ? 94 : 68);
    doc.roundedRect(margin, y, 24, 8, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(passed ? 'PASS' : 'FAIL', margin + 12, y + 5.5, { align: 'center' });
    y += 14;

    // Per-question summary table
    if (questions.length > 0) {
        addPageIfNeeded(20);
        doc.setTextColor(15, 15, 24);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text('Question Summary', margin, y);
        y += 6;

        // Table headers
        doc.setFillColor(230, 230, 245);
        doc.rect(margin, y, contentW, 7, 'F');
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(60, 60, 80);
        doc.text('#', margin + 2, y + 5);
        doc.text('Type', margin + 10, y + 5);
        doc.text('Question', margin + 28, y + 5);
        doc.text('Score', margin + contentW - 14, y + 5);
        y += 8;

        questions.forEach((q, idx) => {
            addPageIfNeeded(8);
            const ansObj = (submission.answers || []).find((a) => a.questionId?.toString() === q._id?.toString());
            const override = (submission.gradeOverrides || []).find((g) => g.questionId?.toString() === q._id?.toString());
            let score = 0;
            if (override) {
                score = override.awardedMarks;
            } else if (q.type === 'mcq' && ansObj?.response === q.correctAnswer) {
                score = q.marks;
            } else if (q.type === 'truefalse' && ansObj?.response === q.correctAnswer) {
                score = q.marks;
            } else if (q.type === 'descriptive' && ansObj?.aiScore != null) {
                score = ansObj.aiScore;
            }

            const rowBg = idx % 2 === 0 ? [255, 255, 255] : [248, 248, 252];
            doc.setFillColor(rowBg[0], rowBg[1], rowBg[2]);
            doc.rect(margin, y, contentW, 7, 'F');
            doc.setTextColor(60, 60, 80);
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.text(`${idx + 1}`, margin + 2, y + 5);
            doc.text(q.type?.toUpperCase() || '—', margin + 10, y + 5);
            const qText = (q.questionText || '').substring(0, 55);
            doc.text(qText + (q.questionText?.length > 55 ? '...' : ''), margin + 28, y + 5);
            const scoreColor = score === q.marks ? [34, 197, 94] : score > 0 ? [245, 158, 11] : [239, 68, 68];
            doc.setTextColor(scoreColor[0], scoreColor[1], scoreColor[2]);
            doc.setFont('helvetica', 'bold');
            doc.text(`${score}/${q.marks}`, margin + contentW - 14, y + 5);
            y += 7;
        });
    }

    y += 6;
    // Footer
    doc.setFillColor(240, 240, 248);
    doc.rect(0, 280, W, 17, 'F');
    doc.setTextColor(120, 120, 140);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text(
        `Generated by Online Exam & Proctoring System  |  ${new Date().toLocaleString('en-IN')}`,
        W / 2,
        288,
        { align: 'center' }
    );

    const examTitle = (submission.examId?.title || 'result').replace(/\s+/g, '_').substring(0, 30);
    doc.save(`result_${examTitle}.pdf`);
};

// ---------------------------------------------------------------------------
// Exam Violation Audit Report PDF
// ---------------------------------------------------------------------------
export const downloadViolationAuditPDF = (violations = [], examTitle = 'Exam', examMeta = {}) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const margin = 14;
    const contentW = W - margin * 2;
    let y = 20;

    const addPageIfNeeded = (h = 15) => {
        if (y + h > 272) {
            doc.addPage();
            y = 20;
        }
    };

    // Header bar
    doc.setFillColor(18, 18, 30);
    doc.rect(0, 0, W, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Online Exam & Proctoring System', margin, 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Violation Audit Report', W - margin, 12, { align: 'right' });
    y = 28;

    // Title
    doc.setTextColor(15, 15, 24);
    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.text(`Violation Audit: ${examTitle}`, margin, y);
    y += 7;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 120);
    const metaLine = [
        examMeta.subject ? `Subject: ${examMeta.subject}` : null,
        examMeta.code ? `Code: ${examMeta.code}` : null,
        `Generated: ${new Date().toLocaleString('en-IN')}`,
    ].filter(Boolean).join('  |  ');
    doc.text(metaLine, margin, y);
    y += 10;

    // Summary stats
    const total = violations.length;
    const unreviewed = violations.filter((v) => !v.reviewed).length;
    const critical = violations.filter((v) => v.severity === 'critical' || v.severity === 'high').length;

    doc.setFillColor(245, 245, 252);
    doc.roundedRect(margin, y, contentW, 16, 2, 2, 'F');
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(60, 60, 80);
    doc.text(`Total Incidents: ${total}`, margin + 5, y + 6);
    doc.text(`Unreviewed: ${unreviewed}`, margin + 5, y + 13);
    doc.text(`High / Critical: ${critical}`, margin + 80, y + 6);
    y += 22;

    // Table headers
    doc.setFillColor(220, 220, 238);
    doc.rect(margin, y, contentW, 8, 'F');
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 40, 60);
    doc.text('Timestamp', margin + 2, y + 5.5);
    doc.text('Student', margin + 40, y + 5.5);
    doc.text('Incident Type', margin + 85, y + 5.5);
    doc.text('Severity', margin + 130, y + 5.5);
    doc.text('Status', margin + 155, y + 5.5);
    y += 9;

    violations.forEach((v, idx) => {
        addPageIfNeeded(9);
        const rowBg = idx % 2 === 0 ? [255, 255, 255] : [248, 248, 252];
        doc.setFillColor(rowBg[0], rowBg[1], rowBg[2]);
        doc.rect(margin, y, contentW, 8, 'F');

        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(60, 60, 80);

        const ts = v.createdAt ? new Date(v.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : '—';
        doc.text(ts, margin + 2, y + 5.5);

        const studentName = (v.studentId?.name || 'Unknown').substring(0, 18);
        doc.text(studentName, margin + 40, y + 5.5);

        const typeLabel = (v.type || 'unknown').split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        doc.text(typeLabel, margin + 85, y + 5.5);

        // Severity badge color
        const sev = v.severity || 'medium';
        const sevColor = sev === 'critical' ? [239, 68, 68] : sev === 'high' ? [249, 115, 22] : sev === 'medium' ? [245, 158, 11] : [100, 180, 100];
        doc.setTextColor(sevColor[0], sevColor[1], sevColor[2]);
        doc.setFont('helvetica', 'bold');
        doc.text(sev.charAt(0).toUpperCase() + sev.slice(1), margin + 130, y + 5.5);

        doc.setTextColor(v.reviewed ? 34 : 245, v.reviewed ? 197 : 158, v.reviewed ? 94 : 11);
        doc.text(v.reviewed ? 'Reviewed' : 'Pending', margin + 155, y + 5.5);

        y += 8;
    });

    if (violations.length === 0) {
        doc.setTextColor(100, 100, 120);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text('No violations recorded for this exam.', margin, y + 8);
    }

    // Footer
    doc.setFillColor(240, 240, 248);
    doc.rect(0, 280, W, 17, 'F');
    doc.setTextColor(120, 120, 140);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text(
        `Generated by Online Exam & Proctoring System  |  ${new Date().toLocaleString('en-IN')}`,
        W / 2,
        288,
        { align: 'center' }
    );

    const filename = `violation_audit_${(examTitle || 'exam').replace(/\s+/g, '_').substring(0, 20)}.pdf`;
    doc.save(filename);
};
