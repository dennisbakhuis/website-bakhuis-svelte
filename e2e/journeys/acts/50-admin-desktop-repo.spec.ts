import { expect, test } from '../support/journey.ts';
import { runDir } from '../support/paths.ts';
import { git } from '../support/shell.ts';
import {
  api,
  dialog,
  expectPushed,
  isStored,
  pushedHead,
  remove,
  stored,
  toast,
  unique,
} from './files/admin.ts';
import { commonsSite, otherClone, publish, refusePushes } from './files/repos.ts';

/** J05-6: what a save commits, push and pull, and a commons that moves under the log's sites. */

const contentHead = () =>
  git(`${runDir()}/content`, '--no-optional-locks', 'rev-parse', 'HEAD').trim();

test(
  'commons sites as overlay and fork, a commons pull, review, push and pull',
  {
    tag: ['@05-5.5', '@05-5.6', '@05-7.1', '@05-7.2', '@05-7.3', '@skip:ios', '@skip:safari'],
  },
  async ({ device, journey }, testInfo) => {
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const overlay = { id: `fra-journey-ledge-${u}`, name: `Journey ledge ${u}` };
    const fork = { id: `fra-journey-wall-${u}`, name: `Journey wall ${u}` };
    const commons = otherClone('commons', testInfo.outputPath('commons'));
    const content = otherClone('content', testInfo.outputPath('content'));
    const save = page.getByRole('button', { name: 'Save', exact: true });
    const text = (label: string) => page.getByRole('textbox', { name: label, exact: true });
    const revisionHead = page.locator('summary', { hasText: /^\s*Revision \d/ });
    const barPush = page.getByRole('button', { name: 'push', exact: true });
    const barPull = page.getByRole('button', { name: 'pull', exact: true });
    const repoButton = page.getByRole('button', { name: /^Repository:/ });
    let release: (() => void) | undefined;
    const sites = (revision: number) => ({
      [`sites/${overlay.id}.md`]: commonsSite(overlay.id, overlay.name, revision),
      [`sites/${fork.id}.md`]: commonsSite(fork.id, fork.name, revision),
    });
    const pullCommons = async () => {
      await page.getByRole('button', { name: 'pull commons' }).click();
      await expect(page.getByText(/Commons (already at )?[0-9a-f]{7}/).first()).toBeVisible({
        timeout: 30_000,
      });
    };

    try {
      publish(commons, `Add journey sites ${u}`, sites(1));

      await journey.step('pull the commons', async () => {
        await page.goto('/admin/sites');
        const before = pushedHead();
        await pullCommons();
        await expect(page.getByText(/Commons [0-9a-f]{7}\s*→\s*[0-9a-f]{7}/)).toBeVisible();
        await expect(page.getByText('· log pinned')).toBeVisible();
        await expectPushed(before, /^Pin the commons at [0-9a-f]+$/);
        await journey.look('commons pulled');
        await page.getByRole('button', { name: 'Close' }).click();
        await pullCommons();
        await expect(page.getByText(/Commons already at [0-9a-f]{7}/)).toBeVisible();
        await page.getByRole('button', { name: 'Close' }).click();
      });

      await journey.step('a commons site: shared fields are locked, your own save', async () => {
        await page.goto(`/admin/sites/${overlay.id}`);
        await expect(page.getByText('This site comes from the shared commons.')).toBeVisible();
        await expect(text('Name')).toHaveAttribute('readonly', '');
        await page.getByRole('tab', { name: /^Location/ }).click();
        await expect(
          page.getByText(/the commons record.s position;\s+fork\s+the\s+site\s+to\s+move\s+it/),
        ).toBeVisible();
        await page.getByRole('tab', { name: /^Details/ }).click();
        await text('Also known as').fill(`Mine ${u}`);
        await journey.look('commons site');
        const before = pushedHead();
        await save.click();
        await expect(toast(page, `${overlay.name} saved`)).toBeVisible();
        await expectPushed(before, `Update site ${overlay.id}`);
        expect(stored(`sites/${overlay.id}.md`)).toMatchObject({
          extends: 'commons',
          base_revision: 1,
        });
        expect(stored(`sites/${overlay.id}.md`).name).toBeUndefined();
      });

      await journey.step('fork the other site', async () => {
        await page.goto(`/admin/sites/${fork.id}`);
        await page.getByRole('button', { name: 'Fork to edit' }).click();
        await expect(page.getByText('Forking: every field is editable now.')).toBeVisible();
        await page.getByRole('button', { name: 'Cancel fork' }).click();
        await expect(text('Name')).toHaveAttribute('readonly', '');
        await page.getByRole('button', { name: 'Fork to edit' }).click();
        await text('Summary').fill(`My own words ${u}`);
        const before = pushedHead();
        await page.getByRole('button', { name: 'Fork & save' }).click();
        await expect(toast(page, `${fork.name} forked from the commons`)).toBeVisible();
        await expectPushed(before, `Fork site ${fork.id}`);
        expect(stored(`sites/${fork.id}.md`)).toMatchObject({ name: fork.name });
      });

      await journey.step('the commons moves on', async () => {
        publish(commons, `Move journey sites ${u}`, sites(2));
        await page.goto('/admin/sites');
        await pullCommons();
        await expect(page.getByText('Stale against the commons now:')).toBeVisible();
        for (const site of [overlay, fork])
          await expect(page.getByRole('link', { name: site.id })).toBeVisible();
        await journey.look('stale after pull');
        await page.getByRole('button', { name: 'Close' }).click();
        await page.getByLabel('Origin').selectOption({ label: 'Stale against the commons' });
        await page.getByLabel('Search', { exact: true }).fill(u);
        await expect(page.locator('tbody tr')).toHaveCount(2);
        await expect(page.getByText(/stale · r1 → r2/).first()).toBeVisible();
      });

      await journey.step('mark both as reviewed', async () => {
        for (const site of [overlay, fork]) {
          await page.goto(`/admin/sites/${site.id}`);
          await expect(page.getByText('commons moved: r1 → r2')).toBeVisible();
          await expect(revisionHead).toContainText('review needed');
          const review = page.getByRole('button', { name: 'Mark as reviewed against revision 2' });
          await page.waitForTimeout(800);
          if (!(await review.isVisible())) await revisionHead.click();
          await journey.look('stale site');
          const before = pushedHead();
          await review.click();
          await expect(
            toast(page, `${site.name} reviewed against commons revision 2`),
          ).toBeVisible();
          await expectPushed(before, `Pin site ${site.id} to commons revision 2`);
          await expect(page.getByText('commons r2', { exact: true })).toBeVisible();
        }
      });

      await journey.step('drop the fork and delete the overlay', async () => {
        await page.goto(`/admin/sites/${fork.id}`);
        await page.waitForTimeout(800);
        if (!(await page.getByRole('button', { name: /^Drop fork/ }).isVisible()))
          await revisionHead.click();
        await page.getByRole('button', { name: /^Drop fork/ }).click();
        const question = dialog(page, `Drop your fork of ${fork.name}?`);
        let before = pushedHead();
        await question.getByRole('button', { name: 'Drop fork' }).click();
        await expect(toast(page, `${fork.name} is back on the commons record`)).toBeVisible();
        await expectPushed(before, `Delete fork of site ${fork.id}`);
        expect(isStored(`sites/${fork.id}.md`)).toBe(false);
        await page.goto(`/admin/sites/${overlay.id}`);
        await page.getByRole('button', { name: 'Delete site' }).click();
        before = pushedHead();
        await dialog(page, `Delete ${overlay.name}?`)
          .getByRole('button', { name: 'Delete' })
          .click();
        await expect(toast(page, `${overlay.name} deleted`)).toBeVisible();
        await expectPushed(before, `Delete overlay of site ${overlay.id}`);
      });

      await journey.step('the repository state when all is pushed', async () => {
        await page.goto('/admin');
        await expect(repoButton).toContainText('clean');
        await repoButton.click();
        await expect(page.getByText('Everything is committed and pushed.')).toBeVisible();
        await expect(page.getByText(/Ahead · behind/)).toBeVisible();
        await expect(page.getByText('Last push')).toBeVisible();
        await journey.look('repository status');
        await expect(barPush).toHaveCount(0);
      });

      await journey.step('pull brings in an edit made elsewhere', async () => {
        publish(content, `Journey note ${u}`, { [`journey-${u}.txt`]: 'from another machine\n' });
        const pushed = pushedHead();
        await page.goto('/admin');
        await barPull.click();
        await expect.poll(contentHead, { timeout: 20_000 }).toBe(pushed);
      });

      await journey.step('a push the remote refuses, then push by hand', async () => {
        release = refusePushes();
        const before = pushedHead();
        const trip = `journey-push-${u}`;
        await api('POST', '/admin/trips', {
          slug: trip,
          name: `Journey push ${u}`,
          start_date: '1999-08-01',
          end_date: '1999-08-02',
        });
        await expect
          .poll(async () => (await api<{ state: string }>('GET', '/admin/repo/status')).state, {
            timeout: 70_000,
            intervals: [2_000],
          })
          .toBe('unpushed');
        await page.goto('/admin');
        await expect(repoButton).toContainText('unpushed');
        await expect(repoButton).toContainText('↑');
        await repoButton.click();
        await expect(page.getByText('Commits are waiting to be pushed.')).toBeVisible();
        await expect(page.getByText(/refused by a journey/)).toBeVisible();
        await journey.look('push refused');
        await page.keyboard.press('Escape');
        release();
        release = undefined;
        await barPush.click();
        await expect(repoButton).toContainText('clean', { timeout: 30_000 });
        await expectPushed(before, `Add trip ${trip}`);
        await remove(`/admin/trips/${trip}`);
      });
    } finally {
      release?.();
      await remove(
        `/admin/sites/${fork.id}`,
        `/admin/sites/${overlay.id}`,
        `/admin/trips/journey-push-${u}`,
      );
      publish(commons, `Remove journey sites ${u}`, {
        [`sites/${overlay.id}.md`]: null,
        [`sites/${fork.id}.md`]: null,
      });
      await api('POST', '/admin/commons/pull');
    }
  },
);
