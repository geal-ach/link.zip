// 엣지 내보내기 형식(CRLF, HREF의 & 원문 유지)의 샘플을 만든다.
import { writeFileSync } from 'node:fs';
const ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const a = (url, name, date, icon) => `<DT><A HREF="${url}" ADD_DATE="${date}"${icon ? ` ICON="${ICON}"` : ''}>${name}</A>`;
const lines = [
  '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
  '<!-- This is an automatically generated file.', '     It will be read and overwritten.', '     DO NOT EDIT! -->',
  '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">', '<TITLE>Bookmarks</TITLE>', '<H1>Bookmarks</H1>', '<DL><p>',
  '    <DT><H3 ADD_DATE="1700000000" LAST_MODIFIED="1700000100" PERSONAL_TOOLBAR_FOLDER="true">즐겨찾기 모음</H3>',
  '    <DL><p>',
  '        ' + a('https://example.com/', '예제 사이트', 1700000001, true),
  '        ' + a('https://example.com/search?q=a&lang=ko&copy=1', '검색 &amp; &lt;테스트&gt; &#39;따옴표&#39; &quot;큰&quot;', 1700000002),
  '        <DT><H3 ADD_DATE="1700000003" LAST_MODIFIED="0">개발</H3>',
  '        <DL><p>',
  '            ' + a('https://github.com/', 'GitHub', 1700000004, true),
  '            ' + a('https://EXAMPLE.com', '예제 중복 (대문자, 슬래시 없음)', 1700000005),
  '            <DT><H3 ADD_DATE="1700000006" LAST_MODIFIED="0">문서</H3>',
  '            <DL><p>',
  '                ' + a('https://developer.mozilla.org/ko/', 'MDN', 1700000007),
  '                ' + a('https://github.com/', 'GitHub 다시', 1700000008),
  '            </DL><p>',
  '        </DL><p>',
  '        <DT><H3 ADD_DATE="1700000009" LAST_MODIFIED="0">빈 폴더</H3>',
  '        <DL><p>',
  '        </DL><p>',
  '        <DT><H3 ADD_DATE="1700000010" LAST_MODIFIED="0">빈 것만 든 폴더</H3>',
  '        <DL><p>',
  '            <DT><H3 ADD_DATE="1700000011" LAST_MODIFIED="0">속 빈 폴더</H3>',
  '            <DL><p>',
  '            </DL><p>',
  '        </DL><p>',
  '        ' + a('javascript:alert(%22hi%22)', '북마클릿', 1700000012),
  '    </DL><p>',
  '    ' + a('https://www.github.com/anthropics', '바깥 항목', 1700000013),
  '</DL><p>',
];
writeFileSync(new URL('./sample.html', import.meta.url), lines.join('\r\n') + '\r\n');
