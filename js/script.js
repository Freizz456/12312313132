/**
 * КЛАСС КАЛЬКУЛЯТОРА
 * Современный подход с использованием ES6+ фич
 */
class Calculator {
    // ПРИВАТНЫЕ ПОЛЯ (доступны только внутри класса)
    #history = '';           // История вычислений
    #current = '0';          // Текущее отображаемое число
    #lastResult = null;      // Последний результат
    #newNumberExpected = false; // Флаг: ожидаем новое число?

    /**
     * КОНСТРУКТОР - вызывается при создании нового калькулятора
     */
    constructor() {
        // Находим элементы дисплея в DOM
        this.display = {
            history: document.getElementById('history'),
            current: document.getElementById('current')
        };
        
        // Запускаем инициализацию
        this.#initializeEventListeners();
        this.#updateDisplay();
    }

    /**
     * ИНИЦИАЛИЗАЦИЯ ОБРАБОТЧИКОВ СОБЫТИЙ
     * Приватный метод (#) - нельзя вызвать извне
     */
    #initializeEventListeners() {
        // Для каждой кнопки калькулятора
        document.querySelectorAll('.calculator__button').forEach(button => {
            button.addEventListener('click', (e) => {
                // Получаем данные из data-атрибутов
                const action = e.currentTarget.dataset.action;
                const value = e.currentTarget.dataset.value;
                const operator = e.currentTarget.dataset.operator;

                // Объект-диспетчер действий (чище чем switch/case)
                const actionHandlers = {
                    'number': () => this.#handleNumber(value),
                    'operator': () => this.#handleOperator(operator),
                    'decimal': () => this.#handleDecimal(),
                    'clear': () => this.#handleClear(),
                    'toggle-sign': () => this.#handleToggleSign(),
                    'percentage': () => this.#handlePercentage(),
                    'calculate': () => this.#handleCalculate()
                };

                // Выполняем нужное действие
                if (actionHandlers[action]) {
                    actionHandlers[action]();
                }
            });
        });

        // Поддержка клавиатуры
        document.addEventListener('keydown', (e) => this.#handleKeyboard(e));
    }

    /**
     * ОБРАБОТКА ВВОДА ЧИСЕЛ
     * @param {string} value - нажатая цифра
     */
    #handleNumber(value) {
        // Если ожидаем новое число - начинаем с него
        if (this.#newNumberExpected) {
            this.#current = value;
            this.#newNumberExpected = false;
        } else {
            // Иначе дописываем к существующему
            // Ограничиваем длину для безопасности
            if (this.#current.length < 15) {
                // Если текущее число "0", заменяем его
                this.#current = this.#current === '0' ? value : this.#current + value;
            }
        }
        this.#updateDisplay();
    }

    /**
     * ОБРАБОТКА ОПЕРАТОРОВ (+, -, *, /)
     * @param {string} operator - математический оператор
     */
    #handleOperator(operator) {
        // Если есть история и не ожидаем новое число - вычисляем промежуточно
        if (this.#history && !this.#newNumberExpected) {
            this.#calculatePartial();
        }
        
        // Если есть последний результат - используем его
        if (this.#lastResult !== null) {
            this.#history = this.#lastResult.toString();
            this.#lastResult = null;
        }

        // Заменяем последний оператор, если его ввели повторно
        const lastChar = this.#history.slice(-1);
        if (this.#history && lastChar.match(/[+\-*/]/)) {
            this.#history = this.#history.slice(0, -1);
        }

        // Добавляем текущее число и оператор в историю
        this.#history += this.#current + operator;
        this.#newNumberExpected = true; // После оператора ждем новое число
        this.#updateDisplay();
    }

    /**
     * ОБРАБОТКА ДЕСЯТИЧНОЙ ТОЧКИ
     */
    #handleDecimal() {
        if (this.#newNumberExpected) {
            this.#current = '0.'; // Начинаем с "0."
            this.#newNumberExpected = false;
        } else if (!this.#current.includes('.')) {
            this.#current += '.'; // Добавляем точку
        }
        this.#updateDisplay();
    }

    /**
     * ПОЛНАЯ ОЧИСТКА (C)
     */
    #handleClear() {
        this.#history = '';
        this.#current = '0';
        this.#lastResult = null;
        this.#newNumberExpected = false;
        this.#updateDisplay();
    }

    /**
     * СМЕНА ЗНАКА (+/-)
     */
    #handleToggleSign() {
        if (this.#current !== '0') {
            this.#current = (parseFloat(this.#current) * -1).toString();
            this.#updateDisplay();
        }
    }

    /**
     * ПРОЦЕНТЫ (%)
     * Сложная логика как в настоящем iOS калькуляторе
     */
    #handlePercentage() {
        if (this.#history) {
            // Если есть операция, процент считается от предыдущего числа
            const lastNumber = parseFloat(this.#current);
            const historyWithoutLast = this.#history.slice(0, -1);
            const lastOperator = this.#history.slice(-1);
            
            if (historyWithoutLast && lastOperator) {
                const baseNumber = this.#safeEvaluate(historyWithoutLast);
                if (baseNumber !== null) {
                    let percentage;
                    // Для + и - процент от первого числа
                    if (lastOperator === '+' || lastOperator === '-') {
                        percentage = (baseNumber * lastNumber) / 100;
                    } else {
                        // Для * и / просто делим на 100
                        percentage = lastNumber / 100;
                    }
                    this.#current = percentage.toString();
                }
            }
        } else {
            // Если нет операции, просто делим на 100
            this.#current = (parseFloat(this.#current) / 100).toString();
        }
        this.#updateDisplay();
    }

    /**
     * ВЫЧИСЛЕНИЕ РЕЗУЛЬТАТА (=)
     */
    #handleCalculate() {
        if (this.#history) {
            const expression = this.#history + this.#current;
            const result = this.#safeEvaluate(expression);
            
            if (result !== null && isFinite(result)) {
                this.#history = '';
                this.#current = result.toString();
                this.#lastResult = result;
                this.#newNumberExpected = true;
            } else {
                this.#handleError('Ошибка');
            }
            this.#updateDisplay();
        }
    }

    /**
     * ПРОМЕЖУТОЧНОЕ ВЫЧИСЛЕНИЕ
     * Используется при вводе операторов
     */
    #calculatePartial() {
        if (this.#history) {
            const expression = this.#history + this.#current;
            const result = this.#safeEvaluate(expression);
            
            if (result !== null && isFinite(result)) {
                this.#lastResult = result;
                this.#history = result + this.#history.slice(-1);
            }
        }
    }

    /**
     * БЕЗОПАСНЫЙ ПАРСЕР МАТЕМАТИЧЕСКИХ ВЫРАЖЕНИЙ
     * Главное отличие от обычных калькуляторов - НЕТ EVAL()
     * @param {string} expression - выражение для вычисления
     * @returns {number|null} результат или null при ошибке
     */
    #safeEvaluate(expression) {
        try {
            // 1. Убираем пробелы
            expression = expression.replace(/\s/g, '');
            
            // 2. ВАЛИДАЦИЯ: только цифры, операторы, точка и скобки
            if (!/^[0-9+\-*/.()]+$/.test(expression)) {
                return null;
            }

            // 3. Заменяем символы для корректного вычисления
            expression = expression
                .replace(/×/g, '*')
                .replace(/÷/g, '/')
                .replace(/−/g, '-');
            
            // 4. БЕЗОПАСНОЕ ВЫЧИСЛЕНИЕ через Function constructor
            // Это безопаснее eval(), т.к. создает функцию в глобальной области
            const calculate = new Function(`return ${expression}`);
            const result = calculate();
            
            // 5. Проверяем на бесконечность и NaN
            if (!isFinite(result) || isNaN(result)) {
                return null;
            }
            
            // 6. Округляем до 10 знаков (избегаем проблем с плавающей точкой)
            return Math.round(result * 1e10) / 1e10;
            
        } catch (error) {
            console.error('Ошибка вычисления:', error);
            return null;
        }
    }

    /**
     * ОБРАБОТКА ОШИБОК
     * @param {string} message - сообщение об ошибке
     */
    #handleError(message) {
        this.#current = message;
        this.#history = '';
        this.#lastResult = null;
        this.#newNumberExpected = true;
        
        // Сбрасываем ошибку через секунду
        setTimeout(() => {
            if (this.#current === message) {
                this.#current = '0';
                this.#updateDisplay();
            }
        }, 1000);
        
        this.#updateDisplay();
    }

    /**
     * ОБНОВЛЕНИЕ ДИСПЛЕЯ
     */
    #updateDisplay() {
        // Форматируем длинные числа в экспоненциальный формат
        const formatNumber = (num) => {
            if (num.length > 12) {
                return parseFloat(num).toExponential(6);
            }
            return num;
        };

        this.display.history.textContent = this.#history;
        this.display.current.textContent = formatNumber(this.#current);
    }

    /**
     * ПОДДЕРЖКА КЛАВИАТУРЫ
     * @param {KeyboardEvent} event - событие клавиатуры
     */
    #handleKeyboard(event) {
        const key = event.key;
        
        // Цифры
        if (key.match(/[0-9]/)) {
            event.preventDefault();
            this.#handleNumber(key);
        } 
        // Точка
        else if (key === '.') {
            event.preventDefault();
            this.#handleDecimal();
        } 
        // Операторы
        else if (key === '+' || key === '-' || key === '*' || key === '/') {
            event.preventDefault();
            this.#handleOperator(key);
        } 
        // Enter или = для вычисления
        else if (key === 'Enter' || key === '=') {
            event.preventDefault();
            this.#handleCalculate();
        } 
        // Escape для очистки
        else if (key === 'Escape') {
            event.preventDefault();
            this.#handleClear();
        } 
        // Backspace для удаления
        else if (key === 'Backspace') {
            event.preventDefault();
            this.#handleBackspace();
        }
    }

    /**
     * УДАЛЕНИЕ ПОСЛЕДНЕГО СИМВОЛА (Backspace)
     */
    #handleBackspace() {
        if (this.#current.length > 1) {
            this.#current = this.#current.slice(0, -1);
        } else {
            this.#current = '0';
        }
        this.#updateDisplay();
    }
}

// СОЗДАЕМ КАЛЬКУЛЯТОР ПОСЛЕ ЗАГРУЗКИ СТРАНИЦЫ
document.addEventListener('DOMContentLoaded', () => {
    new Calculator();
});