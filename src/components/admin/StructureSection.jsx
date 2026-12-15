import React from 'react'
import { DrawerActions, Field } from './AdminDrawer'

export const courseName = course => `${course.level} ${course.letter || ''}`.trim()

export default function StructureSection({
  schools,
  selectedSchool,
  courses,
  selectedCourse,
  students,
  isLoadingSchools,
  isLoadingCourses,
  isLoadingStudents,
  onSelectSchool,
  onCreateSchool,
  onEditSchool,
  onSelectCourse,
  onCreateCourse,
  onEditCourse,
  onCreateStudent,
  onImportStudents,
  onEditStudent,
}) {
  return (
    <div className="admin-section">
      <header className="admin-section__header">
        <h1>Colegios, cursos y alumnos</h1>
        <button type="button" className="btn btn-primary" onClick={onCreateSchool}>
          Crear colegio
        </button>
      </header>

      <div className="admin-structure">
        <section aria-label="Colegios">
          <h2>Colegios</h2>
          {isLoadingSchools ? <p className="admin-muted">Cargando colegios…</p> : null}
          {!isLoadingSchools && schools.length === 0 ? (
            <p className="admin-muted">Aún no hay colegios. Crea el primero.</p>
          ) : null}
          <ul className="admin-pick">
            {schools.map(school => {
              const isSelected = Boolean(selectedSchool) && school.id === selectedSchool.id
              return (
                <li key={school.id}>
                  <button
                    type="button"
                    className={isSelected ? 'is-active' : ''}
                    aria-pressed={isSelected}
                    onClick={() => onSelectSchool(school.id)}
                  >
                    <strong>{school.name}</strong>
                    <small>
                      {school.commune_name || `Comuna ${school.commune_id}`}
                      {String(school.active) === '0' ? ', inactivo' : ''}
                    </small>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        {selectedSchool ? (
          <div className="admin-structure__detail">
            <div className="admin-study__header">
              <h2>{selectedSchool.name}</h2>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => onEditSchool(selectedSchool)}
                >
                  Editar colegio
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={onCreateCourse}
                >
                  Crear curso
                </button>
              </div>
            </div>

            {isLoadingCourses ? <p className="admin-muted">Cargando cursos…</p> : null}
            {!isLoadingCourses && courses.length === 0 ? (
              <p className="admin-muted">Este colegio aún no tiene cursos.</p>
            ) : null}
            {courses.length > 0 ? (
              <div className="admin-chips" role="group" aria-label="Cursos">
                {courses.map(course => {
                  const isSelected = Boolean(selectedCourse) && course.id === selectedCourse.id
                  return (
                    <button
                      key={course.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectCourse(course.id)}
                    >
                      {courseName(course)} <small>{course.year}</small>
                    </button>
                  )
                })}
              </div>
            ) : null}

            {selectedCourse ? (
              <>
                <div className="admin-study__header">
                  <h3>Alumnos de {courseName(selectedCourse)}</h3>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => onEditCourse(selectedCourse)}
                    >
                      Editar curso
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={onImportStudents}
                    >
                      Importar Excel
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={onCreateStudent}
                    >
                      Crear alumno
                    </button>
                  </div>
                </div>

                {isLoadingStudents ? <p className="admin-muted">Cargando alumnos…</p> : null}
                {!isLoadingStudents && students.length === 0 ? (
                  <p className="admin-muted">
                    Este curso aún no tiene alumnos. Créalos uno a uno o impórtalos desde un Excel.
                  </p>
                ) : null}
                {!isLoadingStudents && students.length > 0 ? (
                  <div className="table-responsive">
                    <table className="table admin-table">
                      <thead>
                        <tr>
                          <th>Alumno</th>
                          <th>RUT</th>
                          <th>Edad</th>
                          <th>Género</th>
                          <th>
                            <span className="visually-hidden">Acciones</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map(student => (
                          <tr key={student.id}>
                            <td>
                              <strong>{`${student.name} ${student.surname}`}</strong>
                            </td>
                            <td className="text-nowrap">{student.rut}</td>
                            <td>{student.age}</td>
                            <td>{student.gender}</td>
                            <td>
                              <div className="admin-row-actions">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary"
                                  aria-label={`Editar a ${student.name} ${student.surname}`}
                                  onClick={() => onEditStudent(student)}
                                >
                                  Editar
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function SchoolForm({ form, communes, isEditing, onChange, onSubmit, onClose }) {
  const set = field => event => onChange(field, event.target.value)

  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Nombre" className="is-wide">
        <input className="form-control" required maxLength="100" value={form.name} onChange={set('name')} />
      </Field>
      <Field
        label="Número de la comuna"
        hint="La lista sugiere las comunas que ya tienen colegios."
        className="is-wide"
      >
        <input
          className="form-control"
          required
          inputMode="numeric"
          list="admin-communes"
          value={form.commune_id}
          onChange={set('commune_id')}
        />
      </Field>
      <datalist id="admin-communes">
        {communes.map(commune => (
          <option key={commune.id} value={commune.id}>
            {commune.name}
          </option>
        ))}
      </datalist>
      <Field label="Calle">
        <input className="form-control" required maxLength="80" value={form.street} onChange={set('street')} />
      </Field>
      <Field label="Número">
        <input className="form-control" required maxLength="10" value={form.number} onChange={set('number')} />
      </Field>
      <Field label="Teléfono (opcional)">
        <input className="form-control" maxLength="25" value={form.phone} onChange={set('phone')} />
      </Field>
      <Field label="Estado">
        <select className="form-select" value={form.active} onChange={set('active')}>
          <option value="1">Activo</option>
          <option value="0">Inactivo</option>
        </select>
      </Field>
      <DrawerActions submitLabel={isEditing ? 'Guardar cambios' : 'Crear colegio'} onClose={onClose} />
    </form>
  )
}

export function CourseForm({ form, schools, isEditing, onChange, onSubmit, onClose }) {
  const set = field => event => onChange(field, event.target.value)

  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Colegio" className="is-wide">
        <select className="form-select" required value={form.school_id} onChange={set('school_id')}>
          <option value="">Elige un colegio</option>
          {schools.map(school => (
            <option key={school.id} value={school.id}>
              {school.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Nivel" className="is-wide">
        <input className="form-control" required maxLength="100" value={form.level} onChange={set('level')} />
      </Field>
      <Field label="Letra (opcional)">
        <input className="form-control" maxLength="2" value={form.letter} onChange={set('letter')} />
      </Field>
      <Field label="Año">
        <input
          className="form-control"
          required
          inputMode="numeric"
          pattern="\d{4}"
          title="Cuatro dígitos, por ejemplo 2026"
          value={form.year}
          onChange={set('year')}
        />
      </Field>
      <DrawerActions submitLabel={isEditing ? 'Guardar cambios' : 'Crear curso'} onClose={onClose} />
    </form>
  )
}

export function StudentForm({ form, courses, isEditing, onChange, onSubmit, onClose }) {
  const set = field => event => onChange(field, event.target.value)

  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Curso" className="is-wide">
        <select className="form-select" required value={form.course_id} onChange={set('course_id')}>
          <option value="">Elige un curso</option>
          {courses.map(course => (
            <option key={course.id} value={course.id}>
              {courseName(course)} ({course.year})
            </option>
          ))}
        </select>
      </Field>
      <Field label="Nombre">
        <input className="form-control" required maxLength="35" value={form.name} onChange={set('name')} />
      </Field>
      <Field label="Apellido">
        <input className="form-control" required maxLength="50" value={form.surname} onChange={set('surname')} />
      </Field>
      <Field label="RUT">
        <input className="form-control" required maxLength="15" value={form.rut} onChange={set('rut')} />
      </Field>
      <Field label="Edad">
        <input
          className="form-control"
          type="number"
          required
          min="0"
          max="120"
          value={form.age}
          onChange={set('age')}
        />
      </Field>
      <Field label="Género">
        <select className="form-select" value={form.gender} onChange={set('gender')}>
          <option value="F">Femenino</option>
          <option value="M">Masculino</option>
        </select>
      </Field>
      <Field label="Nacimiento (opcional)">
        <input className="form-control" type="date" value={form.birthday} onChange={set('birthday')} />
      </Field>
      <DrawerActions submitLabel={isEditing ? 'Guardar cambios' : 'Crear alumno'} onClose={onClose} />
    </form>
  )
}

export function StudentImportForm({ fileName, rows, errors, isImporting, onFile, onImport, onClose }) {
  const submit = event => {
    event.preventDefault()
    onImport()
  }

  return (
    <form className="admin-form" onSubmit={submit}>
      <Field
        label="Archivo Excel"
        hint="Columnas: Nombre, Apellido, Rut, Genero, Edad y, si quieres, FechaNacimiento."
        className="is-wide"
      >
        <input className="form-control" type="file" accept=".xlsx,.xls" onChange={onFile} />
      </Field>
      {fileName ? <p className="admin-muted is-wide">Archivo cargado: {fileName}</p> : null}

      {errors.length > 0 ? (
        <div className="alert alert-warning is-wide">
          <strong>Revisa estas filas</strong>
          <ul>
            {errors.slice(0, 8).map(error => (
              <li key={error}>{error}</li>
            ))}
          </ul>
          {errors.length > 8 ? <p>Y {errors.length - 8} más.</p> : null}
        </div>
      ) : null}

      {rows.length > 0 ? (
        <div className="is-wide table-responsive">
          <table className="table admin-table">
            <thead>
              <tr>
                <th>Fila</th>
                <th>Alumno</th>
                <th>RUT</th>
                <th>Género</th>
                <th>Edad</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 10).map(row => (
                <tr key={`${row.rowNumber}-${row.rut}`}>
                  <td>{row.rowNumber}</td>
                  <td>{`${row.name} ${row.surname}`}</td>
                  <td>{row.rut}</td>
                  <td>{row.gender}</td>
                  <td>{row.age}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 10 ? (
            <p className="admin-muted">Se muestran 10 de {rows.length} alumnos.</p>
          ) : null}
        </div>
      ) : null}

      <div className="admin-drawer__actions">
        <button type="submit" className="btn btn-primary" disabled={isImporting || rows.length === 0}>
          {isImporting ? 'Importando…' : 'Importar alumnos'}
        </button>
        <button type="button" className="btn btn-outline-primary" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
