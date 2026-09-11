import React from 'react';

const Input = ({
    label,
    type = 'text',
    name,
    value,
    onChange,
    placeholder,
    error,
    required = false,
    icon,
    className = '',
    id,
    options = [],
    rows = 4,
    ...rest
}) => {
    const inputId = id || `input-${name}`;

    return (
        <div className={`form-group ${error ? 'form-group--error' : ''} ${className}`}>
            {label && (
                <label htmlFor={inputId} className="form-label">
                    {label} {required && <span className="form-label__required">*</span>}
                </label>
            )}
            <div className={`input-wrapper ${icon ? 'input-wrapper--has-icon' : ''} ${type === 'select' ? 'input-wrapper--select' : ''}`}>
                {icon && <span className="input-icon">{icon}</span>}
                
                {type === 'select' ? (
                    <select
                        id={inputId}
                        name={name}
                        value={value}
                        onChange={onChange}
                        required={required}
                        className="input-field"
                        {...rest}
                    >
                        {placeholder && <option value="" disabled>{placeholder}</option>}
                        {options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                ) : type === 'textarea' ? (
                    <textarea
                        id={inputId}
                        name={name}
                        value={value}
                        onChange={onChange}
                        placeholder={placeholder}
                        required={required}
                        rows={rows}
                        className="input-field textarea-field"
                        {...rest}
                    />
                ) : (
                    <input
                        id={inputId}
                        type={type}
                        name={name}
                        value={value}
                        onChange={onChange}
                        placeholder={placeholder}
                        required={required}
                        className="input-field"
                        {...rest}
                    />
                )}
            </div>
            {error && <span className="form-error">{error}</span>}
        </div>
    );
};

export default Input;
