import type { ChecklistSection, Language, LegalAidPacket } from "../../shared/types";
import type { UiCopy } from "../data/translations";

interface PrintablePacketProps {
  copy: UiCopy;
  lang: Language;
  packet: LegalAidPacket;
  checkedIds: string[];
  isEdited: boolean;
  activeDraftText: string;
}

const BRACKET_REGEX = /(\[[^\]]+\])/g;

function PrintBrackets({ text }: { text: string }) {
  const parts = text.split(BRACKET_REGEX);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith("[") && part.endsWith("]") ? (
          <span key={idx} className="print-bracket">
            {part}
          </span>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </>
  );
}

export function PrintablePacket({
  copy,
  lang,
  packet,
  checkedIds,
  isEdited,
  activeDraftText,
}: PrintablePacketProps) {
  const checkedSet = new Set(checkedIds);
  const isCriminal = packet.matterCategory === "Criminal";
  const clauseCodes = packet.eligibility.matchedClauses.map((c) => c.code).join(", ");
  const sectionsOrder: ChecklistSection[] = ["identity", "eligibility", "case"];
  const doneCount = packet.checklist.filter((item) => checkedSet.has(item.id)).length;
  const totalCount = packet.checklist.length;
  const showUrgency =
    packet.isChequeSection138 ||
    packet.urgencyLevel === "urgent" ||
    packet.urgencyLevel === "time_sensitive";

  const photoTop = lang === "hi" ? "हालिया पासपोर्ट" : "Affix recent";
  const photoBottom = lang === "hi" ? "फोटो चिपकाएं" : "passport photo";
  const placeLabel = lang === "hi" ? "स्थान" : "Place";
  const placeMissing = lang === "hi" ? "[शहर / कस्बा]" : "[City / Town]";
  const missingHeading =
    lang === "hi" ? "जमा करने से पहले भरने योग्य खाली स्थान" : "Blanks to fill before submitting";
  const editedTag =
    lang === "hi"
      ? "संपादित मसौदा — आवेदक द्वारा समीक्षित पाठ"
      : "Edited draft — prepared from user-reviewed text";

  const footerPrefix =
    lang === "hi"
      ? "न्यायसेतु · सत्यापन हेतु मसौदा · निःशुल्क हेल्पलाइन: "
      : "NyaySetu · Draft for verification · Free Helpline: ";
  const footerHighlight = "NALSA 15100";
  const footerSuffix = " · nalsa.gov.in";

  return (
    <div className="print-only hidden" aria-hidden="true">
      {/* Frame table reserves repeated bottom clearance so body never overlaps fixed footer */}
      <table className="print-frame">
        <tbody>
          <tr>
            <td className="print-frame-cell">
              {/* PAGE 1: APPLICATION */}
              <div className="print-page-rule" />

              <header className="print-doc-header">
                <h1 className="print-doc-title">{copy.packet.docHeaderTitle}</h1>
                <p className="print-doc-subtitle">{copy.packet.docHeaderSub}</p>
                <p className={`print-doc-meta ${isCriminal ? "print-text-garnet" : "print-text-gold"}`}>
                  {packet.matterCategoryLabel[lang]} · {packet.matterSubType[lang]}
                  {clauseCodes ? ` · ${clauseCodes}` : ""}
                </p>
              </header>

              {isEdited ? (
                <div className="print-edited-body">
                  <p className="print-edited-tag">{editedTag}</p>
                  {activeDraftText.split("\n").map((line, idx) =>
                    line.trim() ? (
                      <p key={idx} className="print-edited-line">
                        <PrintBrackets text={line} />
                      </p>
                    ) : (
                      <div key={idx} className="print-edited-spacer" />
                    ),
                  )}
                </div>
              ) : (
                <>
                  <div className="print-addressee-row">
                    <div className="print-addressee">
                      <p>{copy.packet.toLabel}</p>
                      <p className="print-bold">{copy.packet.secretaryLine}</p>
                      <p>{copy.packet.dlsaLine}</p>
                      <p>
                        {packet.application.addressedDistrict.trim() ? (
                          packet.application.addressedDistrict.trim()
                        ) : (
                          <PrintBrackets text={copy.packet.districtMissing} />
                        )}
                      </p>
                    </div>
                    <div className="print-photo-box">
                      <span>{photoTop}</span>
                      <span>{photoBottom}</span>
                    </div>
                  </div>

                  <table className="print-details-table">
                    <colgroup>
                      <col className="print-col-label" />
                      <col className="print-col-value" />
                    </colgroup>
                    <tbody>
                      <tr>
                        <th>{copy.packet.subjectLabel}</th>
                        <td className="print-bold">
                          <PrintBrackets text={packet.application.subject[lang]} />
                        </td>
                      </tr>
                      <tr>
                        <th>{copy.packet.categoryLabel}</th>
                        <td className={`print-bold ${isCriminal ? "print-text-garnet" : ""}`}>
                          {packet.matterCategoryLabel[lang]} — {packet.matterSubType[lang]}
                        </td>
                      </tr>
                      <tr>
                        <th>{copy.packet.eligibilityLabel}</th>
                        <td className={clauseCodes ? "print-text-olive" : ""}>
                          {clauseCodes
                            ? `${clauseCodes} (${packet.eligibility.matchedClauses.map((c) => c.label[lang]).join("; ")})`
                            : copy.packet.verifyAtDlsa}
                        </td>
                      </tr>
                      {packet.application.applicantFields.map((field, idx) => (
                        <tr key={`${field.label.en}-${idx}`}>
                          <th>{field.label[lang]}</th>
                          <td>
                            {field.isMissing || !field.value.trim() ? (
                              <PrintBrackets text={copy.packet.notProvidedTag} />
                            ) : (
                              <PrintBrackets text={field.value.trim()} />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {showUrgency && packet.urgencyNote[lang] && (
                    <div
                      className={`print-box print-avoid-break ${
                        packet.isChequeSection138 || packet.urgencyLevel === "urgent"
                          ? "print-box-garnet"
                          : "print-box-ochre"
                      }`}
                    >
                      <p className="print-box-title">
                        {packet.isChequeSection138
                          ? copy.packet.cheque138BannerTitle
                          : packet.urgencyLevel === "urgent"
                            ? copy.packet.urgentBannerTitle
                            : copy.packet.timeSensitiveBannerTitle}
                      </p>
                      <p className="print-box-body">{packet.urgencyNote[lang]}</p>
                    </div>
                  )}

                  {packet.application.factsParagraphs.length > 0 && (
                    <section className="print-section">
                      <h2 className="print-section-heading">{copy.packet.factsHeading}</h2>
                      <ol className="print-facts-list">
                        {packet.application.factsParagraphs.map((para, idx) => (
                          <li key={idx} className="print-avoid-break">
                            <span className="print-list-num">{idx + 1}.</span>
                            <span className="print-list-text">
                              <PrintBrackets text={para[lang]} />
                            </span>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {packet.application.reliefRequested[lang] && (
                    <section className="print-section">
                      <h2 className="print-section-heading">{copy.packet.reliefHeading}</h2>
                      <p className="print-body-text print-avoid-break">
                        <PrintBrackets text={packet.application.reliefRequested[lang]} />
                      </p>
                    </section>
                  )}

                  <div className="print-declaration-block print-avoid-break">
                    <p className="print-declaration-text">{copy.packet.declarationText}</p>
                    <div className="print-signature-row">
                      <div className="print-date-col">
                        <p>
                          <span>{copy.packet.dateLabel}: </span>
                          <PrintBrackets text={copy.packet.datePlaceholder} />
                        </p>
                        <p>
                          <span>{placeLabel}: </span>
                          <PrintBrackets text={placeMissing} />
                        </p>
                      </div>
                      <div className="print-sig-col">
                        <div className="print-sig-line">{copy.packet.signatureLabel}</div>
                      </div>
                    </div>
                  </div>
                </>
              )}

            </td>
          </tr>
          {/* PAGE BREAK: CHECKLIST & WHAT HAPPENS NEXT */}
          <tr className="print-break-before">
            <td className="print-frame-cell">
              <div className="print-page-rule" />

                <div className="print-major-head">
                  <h2 className="print-major-title">{copy.packet.tabs.checklist}</h2>
                  {totalCount > 0 && (
                    <span className="print-major-meta">
                      {copy.packet.checklistProgress(doneCount, totalCount)}
                    </span>
                  )}
                </div>
                <p className="print-intro-text">{copy.packet.checklistIntro}</p>

                {sectionsOrder.map((sectionKey) => {
                  const items = packet.checklist.filter((c) => c.section === sectionKey);
                  if (items.length === 0) return null;
                  return (
                    <div key={sectionKey} className="print-check-group">
                      <h3 className="print-check-group-title">
                        {copy.packet.checklistSections[sectionKey]}
                      </h3>
                      <table className="print-check-table">
                        <tbody>
                          {items.map((item) => {
                            const isChecked = checkedSet.has(item.id);
                            const priorityLabel =
                              item.priority === "required"
                                ? copy.packet.requiredText
                                : copy.packet.ifAvailableText;
                            return (
                              <tr key={item.id}>
                                <td className="print-check-box-cell">
                                  <span
                                    className={`print-checkbox ${isChecked ? "print-checkbox-checked" : ""}`}
                                  >
                                    {isChecked && (
                                      <svg viewBox="0 0 12 12" className="print-checkbox-tick">
                                        <path
                                          d="M2.2 6.2L4.9 8.8L9.8 3.3"
                                          fill="none"
                                          stroke="#FFFFFF"
                                          strokeWidth="1.8"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    )}
                                  </span>
                                </td>
                                <td className="print-check-text-cell">
                                  <p
                                    className={`print-check-title ${isChecked ? "print-check-done" : ""}`}
                                  >
                                    {item.title[lang]}
                                  </p>
                                  <p className="print-check-note">
                                    <strong>{priorityLabel}</strong>
                                    {item.note[lang] ? ` · ${item.note[lang]}` : ""}
                                  </p>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })}

                <div className="print-box print-box-tint print-avoid-break">
                  <p className="print-box-body">{copy.packet.checklistTip}</p>
                </div>

                <section className="print-next-section">
                  <h2 className="print-major-title">{copy.packet.tabs.next}</h2>
                  <p className="print-intro-text">{copy.packet.nextIntro}</p>
                  <table className="print-next-table">
                    <tbody>
                      {packet.whatHappensNext.map((step, idx) => (
                        <tr key={idx}>
                          <td className="print-next-num">{String(idx + 1).padStart(2, "0")}.</td>
                          <td className="print-next-body">
                            <p className="print-next-title">{step.stepTitle[lang]}</p>
                            <p className="print-next-detail">{step.detail[lang]}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                {packet.cautions.length > 0 && (
                  <div className="print-box print-box-tint print-avoid-break">
                    <p className="print-box-title">{copy.packet.cautionsHeading}</p>
                    <ul className="print-cautions-list">
                      {packet.cautions.map((item, idx) => (
                        <li key={idx}>{item[lang]}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {packet.missingDetails.length > 0 && !isEdited && (
                  <div className="print-box print-box-ochre print-avoid-break">
                    <p className="print-box-title">{missingHeading}</p>
                    <p className="print-box-body">
                      {packet.missingDetails.map((m) => m.field[lang]).join(" · ")}
                    </p>
                  </div>
                )}
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td>
              <div className="print-footer-spacer" />
            </td>
          </tr>
        </tfoot>
      </table>

      {/* Fixed running footer repeated on every printed A4 page */}
      <footer className="print-running-footer">
        <span>
          {footerPrefix}
          <strong>{footerHighlight}</strong>
          {footerSuffix}
        </span>
      </footer>
    </div>
  );
}
