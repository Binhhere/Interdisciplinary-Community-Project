"""Tests for publishing complete portal HTML without losing the last good build."""
import importlib.util
from pathlib import Path
import os
import stat
import tempfile
import unittest
from unittest.mock import patch

BUILD_PATH = Path(__file__).resolve().parents[2] / 'apps/portal/build.py'
SPEC = importlib.util.spec_from_file_location('ild_portal_build', BUILD_PATH)
build = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(build)


class BuildPublishTests(unittest.TestCase):
    def test_distribution_path_rejects_a_redirect(self):
        with tempfile.TemporaryDirectory() as temp:
            root = os.path.realpath(temp)
            expected = str(Path(root)/'dist_netlify')
            outside = str(Path(root).parent/'different-output')
            original = os.path.realpath
            self.assertEqual(build.distribution_path(root),expected)
            def resolve(path):
                return outside if os.fspath(path)==expected else original(path)
            with patch.object(build.os.path,'realpath',side_effect=resolve):
                with self.assertRaises(ValueError):
                    build.distribution_path(root)

    def test_complete_document_and_no_temp_after_success(self):
        with tempfile.TemporaryDirectory() as temp:
            dest = Path(temp)/'index.html'
            dest.write_text('older complete preview',encoding='utf-8')
            mode = stat.S_IMODE(dest.stat().st_mode)
            build.write_html_atomically(str(dest),'new complete preview')
            self.assertEqual(dest.read_text(encoding='utf-8'),'new complete preview')
            self.assertEqual(list(Path(temp).glob('.portal-build-*.tmp')),[])
            if os.name != 'nt':
                self.assertEqual(stat.S_IMODE(dest.stat().st_mode),mode)

    @unittest.skipUnless(os.name == 'nt','Windows file sharing retries are platform-specific')
    def test_transient_lock_preserves_old_content_until_success(self):
        with tempfile.TemporaryDirectory() as temp:
            dest = Path(temp)/'index.html'
            dest.write_text('older preview',encoding='utf-8')
            real_replace = os.replace
            attempts = 0
            def retry_then_replace(src, path):
                nonlocal attempts
                attempts += 1
                self.assertEqual(dest.read_text(encoding='utf-8'),'older preview')
                if attempts <= 2:
                    raise PermissionError('temporary Windows read lock')
                return real_replace(src,path)
            with patch.object(build.os,'replace',side_effect=retry_then_replace), patch.object(build.time,'sleep'):
                build.write_html_atomically(str(dest),'fresh preview')
            self.assertEqual(attempts,3)
            self.assertEqual(dest.read_text(encoding='utf-8'),'fresh preview')

    def test_failed_replacement_preserves_old_preview_and_cleans_owned_temp(self):
        with tempfile.TemporaryDirectory() as temp:
            dest = Path(temp)/'index.html'
            dest.write_text('older complete preview',encoding='utf-8')
            with patch.object(build.os,'replace',side_effect=PermissionError('persistent read lock')), patch.object(build.time,'sleep'):
                with self.assertRaises(PermissionError):
                    build.write_html_atomically(str(dest),'new preview')
            self.assertEqual(dest.read_text(encoding='utf-8'),'older complete preview')
            self.assertEqual(list(Path(temp).glob('.portal-build-*.tmp')),[])


if __name__ == '__main__':
    unittest.main()
