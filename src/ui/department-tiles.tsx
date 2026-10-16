import { categoryHref, departments } from "../commerce/taxonomy.js";
import ZoneLink from "./zone-link.js";

/** All twelve departments as striped tiles: the home page, the empty cart, search landing and empty results. */
export default function DepartmentTiles() {
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      {departments.map((department) => (
        <li key={department.slug}>
          <ZoneLink
            href={categoryHref(department.slug)}
            className="border-line-2 hover:border-ink flex flex-col gap-[9px] rounded-[7px] border p-3"
          >
            <span aria-hidden="true" className="stripes block h-16 rounded" />
            <span className="text-[13.5px] font-medium">{department.name}</span>
          </ZoneLink>
        </li>
      ))}
    </ul>
  );
}
