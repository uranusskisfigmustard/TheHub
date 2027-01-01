"""Synthetic records only. No external calls or publication."""
import hashlib
import json
import tempfile
import unittest
from unittest.mock import Mock
from pathlib import Path
import statement_sync as sync
import export_audit
import player_assets
import publish_snapshot

def fixture(date='2237-100', label='test'):
    rows = []
    for key, name in sync.NAMES.items():
        title = 'BUSINESS ACCOUNT / CREDIT' if key == 'business' else 'CLAIMS REGISTRY / RECOVERY DEBT'
        body = f'== HUB {title} ==\nSUBJECT: {name}\nAS OF:   {date}\n{label}\n> _'
        rows.append(dict(key=key, character=name, asOf=date, statementText=body))
    return dict(ok=True, statements=rows)

class Exports(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.path = self.root/'snapshot.json'
        self.saved = json.dumps(sync.parse(fixture(), 'player'))
        self.path.write_text(self.saved)

    def test_identical_skips_write(self):
        fetch = Mock(return_value=fixture())
        self.assertEqual(sync.stage('player',fetch,self.path), 'MATCH')
        fetch.assert_called_once()
        self.assertEqual(self.path.read_text(),self.saved)

    def test_incomplete_or_unsafe_feed_preserves_snapshot(self):
        for damage in [lambda r:r.pop(0), lambda r:r.append(r[0]),
                       lambda r:r[1].update(key='john'),lambda r:r[1].update(asOf='2237-000'),
                       lambda r:r[1].update(asOf='2237-366'),lambda r:r[1].update(private='not public'),
                       lambda r:r[0].update(character='Other'),lambda r:r[1].update(statementText='truncated'),
                       lambda r:r.append(dict(r[2],key='cassidy-wright')),
                       lambda r:r[0].update(asOf='2237-101')]:
            sample=fixture()
            damage(sample['statements'])
            with self.assertRaises(ValueError):
                sync.stage('player',lambda:sample,self.path)
            self.assertEqual(self.path.read_text(),self.saved)

    def test_independent_dates_and_reordered_rows(self):
        sample = fixture()
        sample['statements'][0] = fixture('2237-105')['statements'][0]
        sample['statements'].reverse()
        fetch = Mock(return_value=sample)
        self.assertEqual(sync.stage('player', fetch, self.path), 'UPDATED')
        saved = json.loads(self.path.read_text())['statements']
        self.assertEqual({r['key']: r['asOf'] for r in saved},
                         dict(john='2237-105', prue='2237-100', cassidy='2237-100'))
        self.assertEqual(sync.stage('player', fetch, self.path), 'MATCH')
        sample['statements'][2] = fixture('2237-102')['statements'][1]
        self.assertEqual(sync.stage('player', fetch, self.path), 'UPDATED')

    def test_one_rollback_rejects_whole_update_even_if_others_advance(self):
        for index, key in enumerate(('john', 'prue', 'cassidy')):
            with self.subTest(key=key):
                sample = fixture('2237-105')
                sample['statements'][index] = fixture('2237-099')['statements'][index]
                with self.assertRaisesRegex(ValueError, 'newer statement for ' + key):
                    sync.stage('player', lambda: sample, self.path)
                self.assertEqual(self.path.read_text(), self.saved)

    def test_regression_and_error_markers(self):
        for sample in [fixture('2237-099'),fixture(label='#REF!'),fixture(label='#ERROR!')]:
            with self.assertRaises(ValueError):
                sync.stage('player',lambda:sample,self.path)
            self.assertEqual(self.path.read_text(),self.saved)

    def test_moving_source(self):
        fetch = Mock(side_effect=[fixture('2237-101'),fixture('2237-102')])
        with self.assertRaisesRegex(ValueError, 'changed'):
            sync.stage('player',fetch,self.path)
        self.assertEqual(self.path.read_text(),self.saved)

    def test_same_day_correction_and_legacy_key(self):
        payload = fixture(label='approved correction')
        payload['statements'][2]['key']='cassidy-wright'
        fetch = Mock(return_value=payload)
        self.assertEqual(sync.stage('player',fetch,self.path,dry_run=True),'DIFF')
        self.assertEqual(self.path.read_text(),self.saved)
        self.assertEqual(sync.stage('player',fetch,self.path),'UPDATED')
        self.assertEqual(json.loads(self.path.read_text()),sync.parse(payload,'player'))

    def test_business_independent_and_receipt_required(self):
        old = sync.parse(fixture(),'business')
        new = fixture('2237-101')
        row = new['statements'][-1]
        digest = hashlib.sha256(row['statementText'].encode()).hexdigest()
        row['statementText']='\ufeff\u200b'+row['statementText']
        new['statements']=[row]
        for date,h in [('',digest),('2237-100',digest),('2237-101','0'*64)]:
            with self.assertRaises(ValueError):
                sync.candidate('business',new,old,date,h)
        self.assertEqual(sync.candidate('business',new,old,'2237-101',digest),sync.parse(fixture('2237-101'),'business'))

    def test_fingerprint_ignores_order_and_internal_fields(self):
        rows=[{'Title':'One','Price':'50cr'}, {'Title':'Two'}]
        def fp(r):return export_audit.fingerprint('classifiedsfeed',r)
        original=fp(rows)
        rows[0]['Extra']='never output'
        self.assertEqual(fp(rows[::-1]),original)
        rows[0]['Price']='60cr'
        self.assertNotEqual(fp(rows),original)

    def test_repair_comparison_is_by_id_and_does_not_assume_fixed_prices(self):
        a = dict(id='one', estimate=10, completion=25)
        b = dict(id='two', estimate=20, completion=0)
        source = '<script type="application/json" id="repairData">' + json.dumps(dict(asOf='2237-010', items=[a,b])) + '</script>'
        self.assertTrue(export_audit.repair_match(source, dict(asOf='2237-010', items=[b,a])))
        self.assertFalse(export_audit.repair_match(source, dict(asOf='2237-011', items=[a,b])))
        for change in [dict(estimate=12), dict(completion=50), dict(id='new'), dict(status='Changed')]:
            self.assertFalse(export_audit.repair_match(source, dict(asOf='2237-010', items=[b,dict(a,**change)])))
        with self.assertRaises(ValueError):
            export_audit.repair_match(source, dict(asOf='2237-010', items=[a,a]))

    def test_cache_key_is_stable_until_bytes_change(self):
        path=self.root/'client.js'
        path.write_text('first')
        src='<script src="client.js?v=stale"></script>'
        first=player_assets.versioned(src,self.root)
        self.assertNotEqual(first,src)
        self.assertEqual(first,player_assets.versioned(first,self.root))
        path.write_text('second')
        self.assertNotEqual(first,player_assets.versioned(first,self.root))

    def test_warden_keys_include_nested_assets_and_both_shells(self):
        (self.root/'player-routes.js').write_text("{id:'home',label:'Home',href:'./'}")
        (self.root/'index.html').write_text('<main></main>')
        (self.root/'warden').mkdir()
        shared = self.root/'warden-api.js'
        shared.write_text('fixture')
        css = self.root/'warden/base.css'
        css.write_text('first')
        loader = '<script defer src="warden-api.js?v=legacy"></script>'
        editor = self.root/'warden-ship-repairs.html'
        editor.write_text(loader)
        shell = self.root/'warden.html'
        shell.write_text('<link rel="stylesheet" href="warden/base.css">' + loader)
        with self.assertRaisesRegex(ValueError, 'warden-ship-repairs.html.*warden.html'):
            player_assets.verify(self.root)
        self.assertEqual(editor.read_text(),loader)
        player_assets.verify(self.root, write=True)
        player_assets.verify(self.root)
        self.assertIn(editor.read_text(),shell.read_text())
        css.write_text('second')
        with self.assertRaisesRegex(ValueError, 'warden.html'):
            player_assets.verify(self.root)
        shared.write_text('changed')
        with self.assertRaisesRegex(ValueError, 'warden-ship-repairs.html.*warden.html'):
            player_assets.verify(self.root)

    def test_pages_recovery_and_supersession(self):
        file='data/player-statements.json'
        (self.root/'data').mkdir()
        (self.root/file).write_text('fixture')
        graph=Mock()
        graph.release_graph.return_value=([file],{})
        release=dict(ROOT=self.root,SHA='fixture',current=Mock(return_value=True),
                     digest=lambda data: data,release=graph,check_asset=Mock(return_value=None))
        rebuild=Mock()
        publish_snapshot.publish(release,'player',rebuild,Mock())
        rebuild.assert_not_called()
        release['check_asset']=Mock(side_effect=[file,None,None])
        publish_snapshot.publish(release,'player',rebuild,Mock())
        rebuild.assert_called_once()
        release['current'].return_value=False
        with self.assertRaises(RuntimeError):
            publish_snapshot.publish(release,'player',rebuild,Mock())
        rebuild.assert_called_once()

    def test_release_that_never_arrives_fails(self):
        file='data/business-statement.json'
        (self.root/'data').mkdir()
        (self.root/file).write_text('fixture')
        graph=Mock()
        graph.release_graph.return_value=([file],{})
        release=dict(ROOT=self.root,SHA='fixture',current=Mock(return_value=True),
                     digest=lambda data:data,release=graph,check_asset=Mock(return_value=file))
        rebuild=Mock()
        with self.assertRaisesRegex(RuntimeError,'unverified'):
            publish_snapshot.publish(release,'business',rebuild,Mock())
        rebuild.assert_called_once()
