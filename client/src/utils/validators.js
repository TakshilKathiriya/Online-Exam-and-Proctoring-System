/**
 * Validate email format
 */
export const isValidEmail = (email) => {
    return /^\S+@\S+\.\S+$/.test(email);
};

export const isBvmEmail = (email) => {
    return /^[a-zA-Z0-9._%+-]+@bvm?engineering\.ac\.in$/i.test(email);
};

/**
 * Validate password strength
 */
export const isValidPassword = (password) => {
    return password && password.length >= 6;
};

/**
 * Validate required field
 */
export const isRequired = (value) => {
    return value && value.toString().trim().length > 0;
};

/**
 * Validate registration form
 */
export const validateRegisterForm = ({ name, email, password, confirmPassword }) => {
    const errors = {};

    if (!isRequired(name)) {
        errors.name = 'Name is required';
    } else if (name.length > 50) {
        errors.name = 'Name cannot exceed 50 characters';
    }

    if (!isRequired(email)) {
        errors.email = 'Email is required';
    } else if (!isValidEmail(email)) {
        errors.email = 'Please enter a valid email address';
    } else if (!isBvmEmail(email)) {
        errors.email = 'Email must end with @bvmengineering.ac.in';
    }

    if (!isRequired(password)) {
        errors.password = 'Password is required';
    } else if (!isValidPassword(password)) {
        errors.password = 'Password must be at least 6 characters';
    }

    if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match';
    }

    return errors;
};

/**
 * Validate login form
 */
export const validateLoginForm = ({ email, password }) => {
    const errors = {};

    if (!isRequired(email)) {
        errors.email = 'Email is required';
    } else if (!isValidEmail(email)) {
        errors.email = 'Please enter a valid email';
    }

    if (!isRequired(password)) {
        errors.password = 'Password is required';
    }

    return errors;
};
