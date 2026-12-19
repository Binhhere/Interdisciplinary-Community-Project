// Regression checks for the overview sample-data migration. Run with Node.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../apps/portal/src/scripts/06_mock_data.js'), 'utf8');
const boundary = source.indexOf('  function makeSeed()');
assert.ok(boundary > 0, 'Could not locate sample migration boundary');
const addOverviewSamples = vm.runInNewContext(`${source.slice(0, boundary)}\naddOverviewSamples`);

function fixture() {
  return {
    people: ['001', '002', '003', '006', '007', '009', '010', '011'].map(id => ({id: `ILD-${id}`, name: `Person ${id}`})),
    jobs: ['J1', 'J2', 'J3'].map(id => ({id})),
    tickets: [{id: 'existing-ticket', code: 'HR-0410', marker: 'preserve'}],
    applications: [{id: 'existing-application', owner: 'ILD-001', job: 0, marker: 'preserve'}]
  };
}
function unique(values, label) {
  assert.equal(new Set(values).size, values.length, `${label} must be unique`);
}
function validateReferences(data) {
  const people = new Set(data.people.map(person => person.id));
  const validPerson = id => id == null || people.has(id);
  for (const ticket of data.tickets.filter(item => item.id.startsWith('T-DEMO-'))) {
    for (const id of [ticket.creator, ticket.assignee, ticket.receivedBy, ticket.deptReceivedBy,
      ...ticket.history.map(event => event.actor), ...ticket.messages.map(message => message.sender)]) {
      assert.ok(validPerson(id), `${ticket.id} references missing person ${id}`);
    }
  }
  for (const application of data.applications.filter(item => item.id.startsWith('A-DEMO-'))) {
    assert.ok(data.jobs[application.job], `${application.id} references a missing job`);
    for (const id of [application.owner, ...application.history.map(event => event.by)]) {
      assert.ok(validPerson(id), `${application.id} references missing person ${id}`);
    }
  }
}
const expectedApplications = [
  ['A-DEMO-01', 'ILD-009', 'J1', 'received'],
  ['A-DEMO-02', 'ILD-007', 'J2', 'screening'],
  ['A-DEMO-03', 'ILD-010', 'J3', 'waiting'],
  ['A-DEMO-04', 'ILD-011', 'J1', 'interview'],
  ['A-DEMO-05', 'ILD-006', 'J2', 'probation'],
  ['A-DEMO-06', 'ILD-002', 'J3', 'rejected']
];
function validateApplicationSamples(data) {
  const links = data.applications.filter(item => item.id.startsWith('A-DEMO-'))
    .map(item => [item.id, item.owner, data.jobs[item.job]?.id, item.status])
    .sort((a, b) => a[0].localeCompare(b[0]));
  assert.deepEqual(links, expectedApplications, 'Sample applications must keep their owner, job and stage');
}
function validateUnique(data) {
  unique(data.tickets.map(item => item.id), 'Ticket IDs');
  unique(data.tickets.map(item => item.code), 'Ticket codes');
  unique(data.applications.map(item => item.id), 'Application IDs');
}

const normal = fixture();
addOverviewSamples(normal);
assert.equal(normal.tickets.length, 7, 'Expected six new tickets');
assert.equal(normal.applications.length, 7, 'Expected six new applications');
assert.equal(normal.overviewSamplesAdded, true);
assert.equal(normal.tickets[0].marker, 'preserve');
assert.equal(normal.applications[0].marker, 'preserve');
validateUnique(normal);
validateReferences(normal);
validateApplicationSamples(normal);

const partial = fixture();
const missingPerson = partial.people.splice(partial.people.findIndex(person => person.id === 'ILD-002'), 1)[0];
const missingJob = partial.jobs.splice(partial.jobs.findIndex(job => job.id === 'J2'), 1)[0];
addOverviewSamples(partial);
assert.equal(partial.overviewSamplesAdded, false, 'Incomplete migration must remain retryable');
validateReferences(partial);
validateUnique(partial);
assert.deepEqual(partial.applications.map(item => item.id), ['existing-application', 'A-DEMO-01'],
  'Samples must wait until their job and history actor are available');
partial.people.push(missingPerson);
partial.jobs.push(missingJob); // Preserve existing job indices when restoring the fixture.
addOverviewSamples(partial);
assert.equal(partial.overviewSamplesAdded, true);
assert.equal(partial.tickets.length, 7);
assert.equal(partial.applications.length, 7);
validateReferences(partial);
validateUnique(partial);
validateApplicationSamples(partial);
const completed = JSON.stringify(partial);
addOverviewSamples(partial);
assert.equal(JSON.stringify(partial), completed, 'Rerunning migration must be idempotent');
partial.tickets.splice(partial.tickets.findIndex(item => item.id === 'T-DEMO-01'), 1);
partial.applications.splice(partial.applications.findIndex(item => item.id === 'A-DEMO-01'), 1);
addOverviewSamples(partial);
assert.ok(!partial.tickets.some(item => item.id === 'T-DEMO-01'), 'Deleted ticket must not reappear');
assert.ok(!partial.applications.some(item => item.id === 'A-DEMO-01'), 'Deleted application must not reappear');
console.log('Overview sample migration: all checks passed');
