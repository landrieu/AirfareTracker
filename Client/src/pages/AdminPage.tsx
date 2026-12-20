import type { ReactNode } from 'react'
import { api } from '../api.ts'
import { Load } from '../components/Load.tsx'
import { moment } from '../format.ts'
import { useLoad } from '../useLoad.ts'

function Table({ title, heads, rows }: { title: string; heads: string[]; rows: ReactNode[][] }) {
  return (
    <section>
      <h2>{title}</h2>
      <div className="table">
        <table>
          <thead>
            <tr>
              {heads.map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, row) => (
              <tr key={row}>
                {cells.map((cell, column) => (
                  <td key={column}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function AdminPage() {
  const state = useLoad(api.admin)
  return (
    <>
      <h1>Admin</h1>
      <Load state={state} waiting="Loading figures">
        {({ visits, users, routes, trackers, latestVisits, latestTrackers }) => (
          <>
            <dl className="facts">
              {Object.entries({ Visits: visits, Accounts: users, Routes: routes, 'Saved trackers': trackers }).map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value.toLocaleString('en-GB')}</dd>
                </div>
              ))}
            </dl>
            <Table
              title="Latest trackers"
              heads={['Trip', 'Email', 'Status', 'Created']}
              rows={latestTrackers.map(({ id, from, to, userEmail, isActive, createdAt }) => [
                <a key={id} href={`#/tracker/${id}`}>
                  {from} to {to}
                </a>,
                userEmail,
                isActive ? 'Active' : 'Paused',
                moment(createdAt),
              ])}
            />
            <Table
              title="Latest visits"
              heads={['Address', 'City', 'Country', 'When']}
              rows={latestVisits.map(({ address, city, country, createdAt }) => [address, city, country, moment(createdAt)])}
            />
          </>
        )}
      </Load>
    </>
  )
}
