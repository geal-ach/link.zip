// 링크 모음 데이터 로직 테스트. 실행: node --test test/library.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const Core = new Function(read('../index.html').match(/<script id="core">([\s\S]*?)<\/script>/)[1] + '\nreturn Core;')();
const sample = read('./sample.html');

const links = lib => Core.entries(lib.root).filter(e => e.node.type === 'link');
const named = (lib, name) => Core.entries(lib.root).find(e => e.node.name === name).node;
const tree = lib => Core.entries(lib.root).map(e => `${e.node.type[0]}:${[...e.path, e.node.name].join('/')}`);
const imported = () => { const lib = Core.emptyLibrary(); Core.importHtml(lib, sample); return lib; };

test('빈 라이브러리에는 수집함만 있고 폴더 수에 넣지 않는다', () => {
  const lib = Core.emptyLibrary();
  assert.equal(Core.inbox(lib.root).name, '정리할 링크');
  assert.deepEqual(Core.stats(lib.root), { links: 0, folders: 0, duplicates: 0, empty: 0 });
});

test('기존 별표 저장만 있으면 새 구조로 옮긴다', () => {
  const lib = Core.loadLibrary(null, '["https://github.com/"]');
  assert.deepEqual([...lib.stars], ['https://github.com/']);
  Core.importHtml(lib, sample);
  assert.equal(Core.starred(lib.root, lib.stars).length, 2);
});

test('새 저장이 있으면 기존 별표 저장은 보지 않는다', () => {
  const stored = Core.toBackup(Core.emptyLibrary());
  assert.equal(Core.loadLibrary(stored, '["https://github.com/"]').stars.size, 0);
});

test('저장 데이터가 깨져 있으면 조용히 비우지 않고 오류를 낸다', () => {
  assert.throws(() => Core.loadLibrary('{"app":', null));
});

test('HTML을 빈 라이브러리에 불러와 내보내면 원본과 같다', () => {
  assert.equal(Core.exportHtml(imported()), sample);
});

test('같은 HTML을 다시 불러오면 모두 건너뛴다', () => {
  const lib = Core.emptyLibrary();
  assert.deepEqual(Core.importHtml(lib, sample), { added: 8, skipped: 0 });
  const before = tree(lib);
  assert.deepEqual(Core.importHtml(lib, sample), { added: 0, skipped: 8 });
  assert.deepEqual(tree(lib), before);
});

test('주소가 같아도 이름이나 폴더가 다르면 들어온다', () => {
  const lib = imported();
  named(lib, 'MDN').name = '내가 바꾼 이름';
  Core.move(lib.root, new Set([named(lib, 'GitHub').id]), Core.inbox(lib.root).id);
  assert.deepEqual(Core.importHtml(lib, sample), { added: 2, skipped: 6 });
  assert.equal(links(lib).length, 10);
});

test('같은 이름의 폴더가 둘이면 어느 쪽에 있어도 같은 경로로 본다', () => {
  const lib = Core.emptyLibrary();
  Core.addFolder(lib.root, lib.root.id, 'A');
  const second = Core.addFolder(lib.root, lib.root.id, 'A');
  second.children.push({ id: -1, type: 'link', name: 'X', attrs: [['HREF', 'https://x.test/']] });
  const r = Core.importHtml(lib, '<DL><p>\n<DT><H3>A</H3>\n<DL><p>\n<DT><A HREF="https://x.test/">X</A>\n</DL><p>\n</DL><p>\n');
  assert.deepEqual(r, { added: 0, skipped: 1 });
});

test('저장 데이터의 시스템 폴더 이름은 예전 그대로이고 화면 이름만 바뀐다', () => {
  const stored = Core.toBackup(Core.emptyLibrary());
  assert.equal(JSON.parse(stored).root.children[0].name, '수집함');
  assert.equal(Core.inbox(Core.fromBackup(stored).root).name, '정리할 링크');
});

test('예전에 내보낸 HTML의 수집함 폴더도 정리할 링크로 들어온다', () => {
  const lib = Core.emptyLibrary();
  Core.importHtml(lib, '<DL><p>\n<DT><H3>수집함</H3>\n<DL><p>\n<DT><A HREF="https://x.test/">X</A>\n</DL><p>\n</DL><p>\n');
  assert.equal(Core.inbox(lib.root).children.length, 1);
  assert.equal(Core.stats(lib.root).folders, 0);
});

test('링크 추가: 수집함 맨 위에 들어가고 이름이 비면 도메인을 쓴다', () => {
  const lib = Core.emptyLibrary();
  Core.addLinks(lib, [{ url: 'https://www.first.test/a', name: '', memo: '' }], 1800000000);
  Core.addLinks(lib, [{ url: 'https://second.test/', name: '둘째', memo: '메모' }], 1800000001);
  const [a, b] = Core.inbox(lib.root).children;
  assert.deepEqual([a.name, a.memo, Core.attr(a, 'ADD_DATE')], ['둘째', '메모', '1800000001']);
  assert.equal(b.name, 'first.test');
});

test('한 줄 해석: 주소만, 이름 주소, 스킴 없는 주소', () => {
  assert.deepEqual(Core.parseLine('https://a.test/x'), { name: '', url: 'https://a.test/x' });
  assert.deepEqual(Core.parseLine('  Node.js 공식 문서\thttps://nodejs.org/docs  '), { name: 'Node.js 공식 문서', url: 'https://nodejs.org/docs' });
  assert.deepEqual(Core.parseLine('깃허브 github.com/anthropics'), { name: '깃허브', url: 'https://github.com/anthropics' });
  assert.equal(Core.parseLine('주소가 없는 줄'), null);
  assert.equal(Core.parseLine('https://'), null);
});

test('일괄 해석: 빈 줄은 건너뛰고 못 읽은 줄 번호를 알려준다', () => {
  const r = Core.parseBulk('https://a.test\r\n\r\n그냥 글\nB b.test\n');
  assert.deepEqual(r.items.map(i => [i.name, i.url]), [['', 'https://a.test'], ['B', 'https://b.test']]);
  assert.deepEqual(r.bad, [3]);
});

test('일괄 추가는 붙여넣은 순서를 지킨다', () => {
  const lib = Core.emptyLibrary();
  Core.addLinks(lib, Core.parseBulk('a.test\nb.test\nc.test').items);
  assert.deepEqual(Core.inbox(lib.root).children.map(n => n.name), ['a.test', 'b.test', 'c.test']);
});

test('폴더 만들기: 최상위와 하위', () => {
  const lib = Core.emptyLibrary();
  const top = Core.addFolder(lib.root, lib.root.id, '읽을거리', 1800000000);
  Core.addFolder(lib.root, top.id, '나중에', 1800000000);
  assert.deepEqual(tree(lib).slice(1), ['f:읽을거리', 'f:읽을거리/나중에']);
});

test('폴더 삭제: 링크를 수집함으로 옮기거나 함께 지운다', () => {
  let lib = imported();
  assert.equal(Core.deleteFolder(lib.root, named(lib, '개발').id, true), true);
  assert.equal(Core.inbox(lib.root).children.length, 4);
  assert.equal(links(lib).length, 8);
  lib = imported();
  Core.deleteFolder(lib.root, named(lib, '개발').id, false);
  assert.equal(links(lib).length, 4);
  assert.equal(Core.inbox(lib.root).children.length, 0);
});

test('수집함과 즐겨찾기 모음은 지울 수 없다', () => {
  const lib = imported();
  assert.equal(Core.deleteFolder(lib.root, Core.inbox(lib.root).id, true), false);
  assert.equal(Core.deleteFolder(lib.root, named(lib, '즐겨찾기 모음').id, true), false);
});

test('검색은 이름, 주소, 메모를 본다', () => {
  const node = { type: 'link', name: 'Alpha', attrs: [['HREF', 'https://beta.test/']], memo: '감마 기록' };
  for (const q of ['alpha', 'beta', '감마']) assert.equal(Core.matches(node, q), true, q);
  assert.equal(Core.matches(node, 'delta'), false);
});

test('백업은 구조, 이름, 주소, 날짜, 별표, 메모를 그대로 되살린다', () => {
  const lib = imported();
  named(lib, 'MDN').memo = '첫 줄\n둘째 줄';
  lib.stars.add('https://github.com/');
  const back = Core.fromBackup(Core.toBackup(lib));
  assert.equal(Core.toBackup(back), Core.toBackup(lib));
  assert.equal(named(back, 'MDN').memo, '첫 줄\n둘째 줄');
  assert.deepEqual([...back.stars], ['https://github.com/']);
});

test('백업이 아닌 파일은 거절한다', () => {
  for (const bad of ['{}', '[]', 'x', '{"app":"link-box","version":2,"root":{"type":"link"},"stars":[]}',
    '{"app":"link-box","version":2,"root":{"type":"folder","name":"r","attrs":[["A><x","1"]],"children":[]},"stars":[]}']) {
    assert.throws(() => Core.fromBackup(bad), /백업/, bad);
  }
});

test('백업 합치기: 같은 폴더의 같은 주소와 이름은 늘리지 않고 메모와 별표를 합친다', () => {
  const mine = imported(), other = imported();
  named(mine, 'MDN').memo = '내 메모';
  named(other, 'MDN').memo = '백업 메모';
  other.stars.add('https://example.com/');
  Core.addLinks(other, [{ url: 'https://new.test/', name: '새것', memo: '' }]);
  assert.deepEqual(Core.mergeBackup(mine, other), { added: 1, skipped: 8 });
  assert.equal(links(mine).length, 9);
  assert.equal(named(mine, 'MDN').memo, '내 메모\n백업 메모');
  assert.equal(mine.stars.has('https://example.com/'), true);
  assert.deepEqual(Core.mergeBackup(mine, other), { added: 0, skipped: 9 });
  named(other, '새것').name = '다른 이름';
  assert.deepEqual(Core.mergeBackup(mine, other), { added: 1, skipped: 8 });
  assert.equal(named(mine, 'MDN').memo, '내 메모\n백업 메모');
});

test('별표를 넣어 내보내면 즐겨찾기 모음 맨 위에 복사 폴더가 생기고 원본은 그대로다', () => {
  const lib = imported();
  lib.stars.add('https://developer.mozilla.org/ko/');
  const before = Core.toBackup(lib);
  const doc = Core.parse(Core.exportHtml(lib, { favorites: true }));
  assert.deepEqual(doc.root.children[0].children[0].children.map(n => n.name), ['MDN']);
  assert.equal(doc.root.children[0].children[0].name, '자주 가는 페이지');
  assert.equal(Core.toBackup(lib), before);
  assert.equal(Core.exportHtml(lib, { favorites: false }), sample);
});

test('내보낸 파일을 불러오면 복사 폴더는 별표로 돌아온다', () => {
  const lib = imported();
  lib.stars.add('https://developer.mozilla.org/ko/');
  const fresh = Core.emptyLibrary();
  Core.importHtml(fresh, Core.exportHtml(lib, { favorites: true }));
  assert.deepEqual(tree(fresh), tree(lib));
  assert.deepEqual([...fresh.stars], [...lib.stars]);
});

test('수집함은 링크가 있을 때만 내보내고, 다시 불러오면 수집함으로 간다', () => {
  const lib = imported();
  Core.addLinks(lib, [{ url: 'https://new.test/', name: '새것', memo: '안 나감' }]);
  const html = Core.exportHtml(lib);
  assert.match(html, />정리할 링크<\/H3>/);
  assert.doesNotMatch(html, /안 나감/);
  const fresh = Core.emptyLibrary();
  Core.importHtml(fresh, html);
  assert.equal(Core.inbox(fresh.root).children.length, 1);
  assert.equal(Core.stats(fresh.root).folders, Core.stats(lib.root).folders);
});

test('사라진 주소의 별표만 지운다. 옮겨 온 별표는 남는다', () => {
  const lib = imported();
  lib.stars = new Set(['https://github.com/', 'https://developer.mozilla.org/ko/', 'https://not-yet.test/']);
  const before = Core.clone(lib.root);
  Core.remove(lib.root, new Set([named(lib, 'MDN').id, named(lib, 'GitHub').id]));
  Core.pruneStars(before, lib);
  assert.deepEqual([...lib.stars], ['https://github.com/', 'https://not-yet.test/']);
});

test('중복에서 하나씩 남길 때 메모가 있는 항목은 잃지 않는다', () => {
  const lib = imported();
  named(lib, 'GitHub 다시').memo = '남겨야 함';
  const ids = Core.extraCopies(lib.root);
  assert.equal(ids.has(named(lib, 'GitHub 다시').id), false);
  assert.equal(ids.has(named(lib, 'GitHub').id), true);
  named(lib, 'GitHub').memo = '이것도';
  assert.equal(Core.extraCopies(lib.root).has(named(lib, 'GitHub').id), false);
});

// 사파리 내보내기는 전체를 감싸는 <DL>이 없다.
const safari = (...body) => ['<!DOCTYPE NETSCAPE-Bookmark-file-1>', '<HTML>',
  '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">', '<Title>Bookmarks</Title>', '<H1>Bookmarks</H1>',
  ...body, '</HTML>'].join('\n');
const dtLink = name => `<DT><A HREF="https://${name}.test/">${name}</A>`;
const dtFolder = (name, ...body) => [`<DT><H3 FOLDED>${name}</H3>`, '<DL><p>', ...body, '</DL><p>'].join('\n');
const read1 = text => { const lib = Core.emptyLibrary(); Core.importHtml(lib, text); return tree(lib).slice(1); };

test('사파리: 폴더 안 링크를 폴더 구조째 모두 읽는다', () => {
  const text = safari(dtFolder('BookmarksBar', dtLink('a'), dtFolder('안쪽', dtLink('b'))), dtFolder('BookmarksMenu', dtLink('c')));
  assert.deepEqual(read1(text), ['f:BookmarksBar', 'l:BookmarksBar/a', 'f:BookmarksBar/안쪽', 'l:BookmarksBar/안쪽/b', 'f:BookmarksMenu', 'l:BookmarksMenu/c']);
});

test('사파리: 최상위 링크와 폴더가 섞여 있어도 모두 읽는다', () => {
  const text = safari(dtLink('first'), dtFolder('F', dtLink('in')), dtLink('middle'), dtFolder('빈'), dtLink('last'));
  assert.deepEqual(read1(text), ['l:first', 'f:F', 'l:F/in', 'l:middle', 'f:빈', 'l:last']);
});

test('사파리: 폴더 없이 링크만 있어도 읽는다', () => {
  assert.deepEqual(read1(safari(dtLink('a'), dtLink('b'))), ['l:a', 'l:b']);
});

test('감싸는 <DL>이 없는 파일도 폴더 안에서 끊기면 오류를 낸다', () => {
  const cut = safari(dtLink('a'), '<DT><H3>F</H3>', '<DL><p>', dtLink('b'));
  assert.throws(() => Core.parse(cut), /끊겨/);
});

test('북마크가 아닌 파일과 감싸는 <DL>이 닫히지 않은 파일은 거절한다', () => {
  assert.throws(() => Core.parse('<html><a href="https://a.test/">a</a></html>'), /북마크/);
  assert.throws(() => Core.parse(sample.slice(0, sample.lastIndexOf('</DL>'))), /끊겨/);
});
