import { html } from "../../src/template/index.js";
import define from "../../src/define.js";
import { dispatch } from "../../src/utils.js";
import { resolveTimeout } from "../helpers.js";
import store from "../../src/store.js";

describe("html:", () => {
  let fragment;

  beforeEach(() => {
    fragment = document.createElement("custom-element");
    document.body.appendChild(fragment);
  });

  afterEach(() => {
    document.body.removeChild(fragment);
  });

  const getArrayValues = (f) =>
    Array.from(f.children).map((child) => child.textContent);

  it("throws for implicit usage of slot element in nested template", () => {
    const render = html` <div>${html` <slot></slot> `}</div> `;

    expect(() => {
      render(fragment);
    }).toThrow();
  });

  it("throws for implicit usage of style or slot element in nested template", () => {
    const render = html` <div>${html` <slot></slot> `}</div> `;

    expect(() => {
      render(fragment);
    }).toThrow();
  });

  it("renders static content", () => {
    const render = html` <div>static content<!-- some comment --></div> `;
    render(fragment);
    expect(fragment.children[0].outerHTML).toBe(
      "<div>static content<!-- some comment --></div>",
    );
  });

  it("creates template unique id", () => {
    const renderOne = () => html` <div>value:</div> `;
    const renderTwo = (value) => html` <div>value:${value}</div> `;

    renderOne()(fragment);
    renderTwo(0)(fragment);

    expect(fragment.children[0].textContent).toBe("value:0");
  });

  it("reuses the same elements when re-render", () => {
    const render = (value) => html`
      <!-- some comment -->
      <div>${value}</div>
    `;
    render(0)(fragment);
    const div = fragment.children[0];
    render(1)(fragment);

    expect(fragment.children[0]).toBe(div);
    expect(div.innerHTML).toBe("1");
  });

  it("logs template with highlight expression when an error occur", () => {
    define({
      tag: "test-html-object-property",
    });

    const renderWithNewLines = (value) => html`
      <test-html-object-property onclick=${value}>
        <div></div>
      </test-html-object-property>
    `;

    // prettier-ignore
    const renderWithoutNewLines = (value) => html`<test-html-object-property onclick=${value}></test-html-object-property>`;

    expect(() => {
      renderWithNewLines("fn")(fragment);
    }).toThrow();
    expect(() => {
      renderWithoutNewLines("fn")(fragment);
    }).toThrow();
  });

  it("warns when not defined element is found", () => {
    const spy = spyOn(console, "warn");

    html` <not-defined-element></not-defined-element> `(fragment);

    expect(spy).toHaveBeenCalledTimes(1);

    html`
      <not-defined-element></not-defined-element>
      <not-defined-element-other></not-defined-element-other>
    `(fragment);

    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("logs template with marked expression when it throws", () => {
    const spy = spyOn(console, "error");

    expect(() =>
      html`
        <div>
          <p class="${"a"}" title="${"b"}" onclick="${"wrong"}"></p>
        </div>
      `(fragment),
    ).toThrow();

    expect(spy).toHaveBeenCalledOnceWith(
      [
        "Error while updating template expression in <custom-element>:",
        "| <div>",
        '|   <p class="${...}" title="${...}" onclick="${...}"></p>',
        "----------------------------------------------^^^^^^",
        "| </div>",
      ].join("\n"),
    );
  });

  it("clears arguments cache when template changes", () => {
    html` <div>${10}</div> `(fragment);
    html` <span>${10}</span> `(fragment);
    expect(fragment.children[0].innerHTML).toBe("10");
  });

  it("replaces resolved nested custom element template", (done) => {
    define({
      tag: "test-replace-trigger",
      render: () => html` content `,
    });

    const render = (flag) => html`
      ${flag && html` <test-replace-trigger></test-replace-trigger> `}<button
      ></button>
    `;
    render(true)(fragment);

    resolveTimeout(() => {
      render(false)(fragment);
      expect(fragment.children.length).toBe(1);
      done();
    });
  });

  it("sets the property value of the nested element", () => {
    define({
      tag: "test-html-assert-nested",
      value: "",
    });

    define({
      tag: "test-html-assert",
      value: "test",
      target: ({ render }) => render().querySelector("div"),
      render: ({ value }) =>
        html`<test-html-assert-nested
          value="${value}"
        ></test-html-assert-nested>`,
    });

    const render = html`<test-html-assert></test-html-assert>`;

    render(fragment);

    const el = fragment.children[0];

    return resolveTimeout(() => {
      expect(() => {
        el.value = "other";
        el.target;
      }).not.toThrow();
    });
  });

  describe("attribute expression with combined text value", () => {
    const render = (two, three) => html`
      <div name="test" class="class-one ${two} ${three}"></div>
    `;

    it("sets attribute", () => {
      render("class-two", "class-three")(fragment);
      expect(fragment.children[0].getAttribute("class")).toBe(
        "class-one class-two class-three",
      );
    });

    it("sets property", () => {
      define({
        tag: "test-html-computed-property",
        value: "",
      });
      html`
        <test-html-computed-property
          value="asd-${"test"}-${"other"}"
        ></test-html-computed-property>
      `(fragment);
      expect(fragment.children[0].value).toBe("asd-test-other");
    });

    it("sets attribute for read-only property", () => {
      html` <input list="list-${"one"}" /> `(fragment);
      expect(fragment.children[0].getAttribute("list")).toBe("list-one");
    });

    it("does not set undefined value", () => {
      render()(fragment);
      expect(fragment.children[0].getAttribute("class")).toBe("class-one  ");
    });

    it("clears attribute", () => {
      render("class-two", "class-three", "some text")(fragment);
      render("", "", "some text")(fragment);
      expect(fragment.children[0].getAttribute("class")).toBe("class-one  ");
    });
  });

  describe("href attribute expression with multiple expressions", () => {
    const render = (one, two) =>
      html`<div>${html`<a href="${one}/something/${two}"></a>`}</div>`;

    it("sets attribute", () => {
      render("example.com", "test")(fragment);
      expect(fragment.children[0].children[0].getAttribute("href")).toBe(
        "example.com/something/test",
      );
    });

    it("updates attribute", () => {
      render("example.com", "test")(fragment);
      render("example.com", "other")(fragment);
      expect(fragment.children[0].children[0].getAttribute("href")).toBe(
        "example.com/something/other",
      );
    });

    it("clears attribute", () => {
      render("example.com", "test")(fragment);
      render("", "")(fragment);
      expect(fragment.children[0].children[0].getAttribute("href")).toBe(
        "/something/",
      );
    });
  });

  describe("attribute expression with non existing property", () => {
    const render = (value) => html` <div text-property="${value}"></div> `;

    beforeEach(() => render("value")(fragment));

    it("sets attribute", () => {
      expect(fragment.children[0].getAttribute("text-property")).toBe("value");
    });

    it("removes property", () => {
      render(false)(fragment);
      expect(fragment.children[0].hasAttribute("text-property")).toBe(false);
    });

    it("re-creates property", () => {
      render(false)(fragment);
      render(true)(fragment);
      expect(fragment.children[0].hasAttribute("text-property")).toBe(true);
      expect(fragment.children[0].getAttribute("text-property")).toBe("");
    });

    it("does not update attribute with the same value", () => {
      const spy = spyOn(fragment.children[0], "setAttribute");
      render("value")(fragment);
      expect(spy).toHaveBeenCalledTimes(0);
    });
  });

  describe("attribute expression with existing property", () => {
    it("sets input properties", () => {
      html` <input type="checkbox" checked="  ${true}  " value=${"asd"} /> `(
        fragment,
      );
      expect(fragment.children[0].checked).toBe(true);
      expect(fragment.children[0].value).toBe("asd");
    });

    it("sets div hidden property", () => {
      html` <div hidden="${false}" dsa="${"one"}" asd="${"two"}"></div> `(
        fragment,
      );
      expect(fragment.children[0].hidden).toBe(false);
      expect(fragment.children[0].getAttribute("dsa")).toBe("one");
      expect(fragment.children[0].getAttribute("asd")).toBe("two");
    });

    it("sets property using camelCase name", () => {
      define({
        tag: "test-html-property",
        customProperty: 0,
      });

      const render = html`
        <test-html-property title=${""} customProperty=${1}>
        </test-html-property>
      `;

      render(fragment);

      expect(fragment.children[0].customProperty).toBe(1);
    });

    it("sets property using dashed name", () => {
      define({
        tag: "test-html-property",
        customProperty: 0,
      });

      const render = html`
        <test-html-property title=${""} custom-property=${1}>
        </test-html-property>
      `;

      render(fragment);

      expect(fragment.children[0].customProperty).toBe(1);
    });

    it("sets attribute for read-only property", () => {
      html`
        <form id="test-html-form"></form>
        <input form="${"test-html-form"}" list="${"test-html-list"}" />
      `(fragment);

      const input = fragment.children[1];
      expect(input.getAttribute("list")).toBe("test-html-list");
      expect(input.form).toBe(fragment.children[0]);
    });

    it("sets attribute for getter-only property of external element", () => {
      class TestGetterOnlyElement extends HTMLElement {
        get rowHeight() {
          return Number(this.getAttribute("row-height"));
        }
      }

      customElements.define("test-html-getter-only", TestGetterOnlyElement);

      html`
        <test-html-getter-only row-height="${40}"></test-html-getter-only>
      `(fragment);

      expect(fragment.children[0].rowHeight).toBe(40);
    });
  });

  describe("class expression attribute", () => {
    const render = (classList) => html` <div class=${classList}></div> `;
    const hasClass = (className) =>
      fragment.children[0].classList.contains(className);

    it("sets string value", () => {
      render("class-one")(fragment);
      expect(hasClass("class-one")).toBe(true);

      render("class-one class-two   ")(fragment);
      expect(hasClass("class-one")).toBe(true);
      expect(hasClass("class-two")).toBe(true);

      render("")(fragment);
      expect(fragment.children[0].classList.length).toBe(0);
    });

    it("sets array value", () => {
      render(["class-one", "class-two class-three", ""])(fragment);
      expect(hasClass("class-one")).toBe(true);
      expect(hasClass("class-two")).toBe(true);
      expect(hasClass("class-three")).toBe(true);
    });

    it("sets object value", () => {
      render({
        "class-one": true,
        "class-two": true,
        "class-three": false,
        "": true,
      })(fragment);

      expect(hasClass("class-one")).toBe(true);
      expect(hasClass("class-two")).toBe(true);
      expect(hasClass("class-three")).toBe(false);
    });

    it("updates values", () => {
      render(["one", "two three"])(fragment);
      render(["one", "four"])(fragment);

      expect(hasClass("one")).toBe(true);
      expect(hasClass("two")).toBe(false);
      expect(hasClass("three")).toBe(false);
      expect(hasClass("four")).toBe(true);
    });
  });

  describe("style expression attribute", () => {
    const renderObject = (styleList) => html`
      <div style="${styleList}"></div>
    `;
    const renderAttr = (text) => html`
      <div style="color: red; ${text}" asd="<>/">
        <div style="color: red; ${text}"></div>
      </div>
      <div>this is some text with style = " " style=</div>
    `;

    it("throws for invalid expression value", () => {
      expect(() => {
        renderObject(undefined)(fragment);
      }).toThrow();
    });

    it("sets style property", () => {
      renderObject({ backgroundColor: "red" })(fragment);
      expect(fragment.children[0].style["background-color"]).toBe("red");
    });

    it("removes deleted style property", () => {
      renderObject({ backgroundColor: "red" })(fragment);
      renderObject({})(fragment);
      expect(fragment.children[0].style["background-color"]).toBe("");
    });

    it("removes falsy style property", () => {
      renderObject({ backgroundColor: "red" })(fragment);
      renderObject({ backgroundColor: "" })(fragment);
      expect(fragment.children[0].style["background-color"]).toBe("");
    });

    it("sets attribute", () => {
      renderAttr("background-color: red")(fragment);
      expect(fragment.children[0].style["background-color"]).toBe("red");
      expect(fragment.children[0].children[0].style["background-color"]).toBe(
        "red",
      );
    });

    it('deos not change text content with "style=" [IE]', () => {
      renderAttr()(fragment);
      expect(fragment.children[1].childNodes[0].textContent).toBe(
        'this is some text with style = " " style=',
      );
    });
  });

  describe("event attribute expression", () => {
    const render = (value) => html`
      <button onclick=${value}></button><button onclick=${value}></button>
    `;
    const renderWithQuotes = (value) => html`
      <button onclick="${value}"></button>
    `;

    const click = () => fragment.children[0].click();
    let spy;

    beforeEach(() => {
      spy = jasmine.createSpy("event callback");
    });

    it("throws for other type than function and attaches event after", () => {
      expect(() => {
        render({})(fragment);
      }).toThrow();
      render(spy)(fragment);
      click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it("attaches event listener", () => {
      render(spy)(fragment);
      click();
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.calls.first().args[0]).toBe(fragment);
    });

    it("attaches event listener in quotes", () => {
      renderWithQuotes(spy)(fragment);
      click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it("detaches event listener without options", () => {
      render(spy)(fragment);
      click();
      render()(fragment);
      click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it("detaches event listener with options", () => {
      spy.options = true;
      render(spy)(fragment);
      click();
      render()(fragment);
      click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it("replaces event listener", () => {
      render(spy)(fragment);
      click();

      const newSpy = jasmine.createSpy("new event callback");
      render(newSpy)(fragment);
      click();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(newSpy).toHaveBeenCalledTimes(1);
    });

    it("applies the third options argument", () => {
      const callback = (host, event) => spy(event.eventPhase);
      callback.options = true;

      html`
        <div onclick="${callback}">
          <button></button>
        </div>
      `(fragment);

      fragment.children[0].children[0].click();
      expect(spy.calls.first().args[0]).toBe(1);
    });
  });

  describe("text content expression", () => {
    const render = (one, two) => html`
      <style>
        div {
          color: red;
        }
      </style>
      <div id="text">${one}, ${two}</div>
    `;

    beforeEach(() => render("one", "two")(fragment));

    it("renders values", () => {
      expect(fragment.shadowRoot.querySelector("div").textContent).toBe(
        "one, two",
      );
    });

    it("updates values", () => {
      render("two", "one")(fragment);
      expect(fragment.shadowRoot.querySelector("div").textContent).toBe(
        "two, one",
      );
    });

    it("removes values", () => {
      render(false, null)(fragment);

      expect(fragment.shadowRoot.querySelector("div").textContent).toBe(", ");
    });
  });

  describe("template content expression", () => {
    const render = (flag) => html`
      <div>value: ${flag && html` <span>${"one"}</span> `}</div>
    `;

    beforeEach(() => render(true)(fragment));

    it("renders template", () => {
      expect(fragment.children[0].children[0].outerHTML).toBe(
        "<span>one</span>",
      );
    });

    it("removes template", () => {
      render(false)(fragment);
      expect(fragment.children[0].children.length).toBe(0);
    });
  });

  describe("flat array content expression with primitive values", () => {
    const render = (items) =>
      // prettier-ignore
      html`${items}`;

    beforeEach(() => {
      render([1, 2, 3])(fragment);
    });

    it("renders an array", () => {
      render([1, 2, 3])(fragment);
      expect(fragment.innerHTML).toBe("123");
    });

    it("re-renders an array", () => {
      expect(fragment.innerHTML).toBe("123");
    });

    it("removes an array", () => {
      render([])(fragment);
      expect(fragment.innerHTML).toBe("");
    });

    it("re-order an array", () => {
      render([3, 1, 2])(fragment);
      expect(fragment.innerHTML).toBe("312");
    });
  });

  describe("flat array content expression", () => {
    const render = (items) => html`
      ${items && items.map((v) => html` <span>${v}</span> `.key(v))}
    `;

    beforeEach(() => {
      render([1, 2, 3])(fragment);
    });

    it("renders an array", () => {
      expect(getArrayValues(fragment)).toEqual(["1", "2", "3"]);
    });

    it("removes an array", () => {
      render(false)(fragment);

      expect(fragment.childNodes.length).toBe(3);
      expect(getArrayValues(fragment)).toEqual([]);
    });

    it("empties an array", () => {
      render([])(fragment);

      expect(fragment.childNodes.length).toBe(3);
      expect(fragment.children.length).toBe(0);
      expect(getArrayValues(fragment)).toEqual([]);
    });

    it("re-renders an array", () => {
      const items = Array.from(fragment.children);

      render([1, 2, 3, 4])(fragment);
      expect(Array.from(fragment.children).slice(0, 3)).toEqual(items);
      expect(getArrayValues(fragment)).toEqual(["1", "2", "3", "4"]);
    });

    it("pops an array", () => {
      render([1, 2])(fragment);
      expect(getArrayValues(fragment)).toEqual(["1", "2"]);
    });

    it("moves items of an array", () => {
      render([3, 1, 2])(fragment);
      expect(getArrayValues(fragment)).toEqual(["3", "1", "2"]);
    });

    it("reverses an array", () => {
      const firstItem = fragment.children[0];
      render([4, 2, 1])(fragment);

      expect(getArrayValues(fragment)).toEqual(["4", "2", "1"]);
      expect(fragment.children[2]).toBe(firstItem);
    });

    it("reuse DOM elements using string id", () => {
      render(["one", "one", "one", "two"])(fragment);
      const items = Array.from(fragment.children);
      render(["two", "one", "one"])(fragment);
      expect(Array.from(fragment.children)).toEqual([
        items[3],
        items[0],
        items[1],
      ]);
    });

    it("does not throw for duplicated id from key method", () => {
      expect(() => {
        html` ${[1, 2, 3].map(() => html``.key(1))} `(fragment);
      }).not.toThrow();
    });

    it("preserves custom elements state when moving items", () => {
      if (!("moveBefore" in Element.prototype)) return;

      const connect = jasmine.createSpy("connect");
      const disconnect = jasmine.createSpy("disconnect");

      define({
        tag: "test-html-move-item",
        value: {
          value: undefined,
          connect: () => {
            connect();
            return disconnect;
          },
        },
      });

      const renderItems = (items) => html`
        ${items.map((v) =>
          html`<test-html-move-item>${v}</test-html-move-item>`.key(v),
        )}
      `;

      renderItems([1, 2, 3])(fragment);

      return resolveTimeout(() => {
        expect(connect).toHaveBeenCalledTimes(3);
        renderItems([3, 1, 2])(fragment);

        return resolveTimeout(() => {
          expect(getArrayValues(fragment)).toEqual(["3", "1", "2"]);
          expect(connect).toHaveBeenCalledTimes(3);
          expect(disconnect).toHaveBeenCalledTimes(0);
        });
      });
    });
  });

  describe("array content expression with siblings after the list", () => {
    it("does not move siblings when items are reordered", () => {
      const connected = jasmine.createSpy("connected");

      if (!customElements.get("test-html-list-sibling")) {
        customElements.define(
          "test-html-list-sibling",
          class extends HTMLElement {
            connectedCallback() {
              this.onconnected?.();
            }
          },
        );
      }

      const render = (items) => html`
        <div>
          ${items.map((v) => html`<span>${v}</span>`.key(v))}
          <test-html-list-sibling></test-html-list-sibling>
          <test-html-list-sibling></test-html-list-sibling>
        </div>
      `;

      render([1, 2, 3])(fragment);

      const el = fragment.children[0];
      const siblings = Array.from(el.children).slice(3);
      for (const sibling of siblings) sibling.onconnected = connected;

      render([2, 1, 3])(fragment);

      expect(getArrayValues(el)).toEqual(["2", "1", "3", "", ""]);
      expect(Array.from(el.children).slice(3)).toEqual(siblings);
      expect(connected).toHaveBeenCalledTimes(0);
    });
  });

  describe("array content expression with DOM nodes", () => {
    let a;
    let b;
    let c;

    beforeEach(() => {
      [a, b, c] = ["a", "b", "c"].map((text) => {
        const el = document.createElement("span");
        el.textContent = text;
        return el;
      });
    });

    // prettier-ignore
    const render = (value) => html`<div>${value}</div><p>after</p>`;
    const getNodes = () => Array.from(fragment.children[0].children);

    it("shortens an array", () => {
      render([a, b, c])(fragment);

      render([b, c])(fragment);
      expect(getNodes()).toEqual([b, c]);

      render([c])(fragment);
      expect(getNodes()).toEqual([c]);
    });

    it("reorders an array", () => {
      render([a, b, c])(fragment);

      for (const items of [
        [b, a, c],
        [c, b, a],
        [a, c, b],
        [b, c, a],
      ]) {
        render(items)(fragment);
        expect(getNodes()).toEqual(items);
      }
    });

    it("extends an array from the start", () => {
      render([b, c])(fragment);
      render([a, b, c])(fragment);
      expect(getNodes()).toEqual([a, b, c]);
    });

    it("removes an array after reorder", () => {
      render([a, b, c])(fragment);
      render([c, a, b])(fragment);
      render()(fragment);
      expect(getNodes()).toEqual([]);
    });

    it("moves a node between reordered items with keys", () => {
      const renderItems = (items) =>
        // prettier-ignore
        render(items.map(([id, node]) => html`<i>${id}</i>${node}`.key(id)));
      const getContent = () => fragment.children[0].textContent;

      renderItems([
        [1, a],
        [2, b],
        [3, c],
      ])(fragment);
      renderItems([
        [3, a],
        [1, b],
        [2, c],
      ])(fragment);

      expect(getContent()).toBe("3a1b2c");
    });

    it("keeps siblings when a node is taken from the end of a nested array", () => {
      // prettier-ignore
      const renderItems = (first, second) =>
        html`<div>${first}${second}<b>last</b></div>`;

      renderItems([a], [b])(fragment);
      renderItems([b], "text")(fragment);

      expect(fragment.children[0].textContent).toBe("btextlast");
    });
  });

  describe("array content expression updated to an empty array", () => {
    // prettier-ignore
    const render = (value) => html`<div>${value}</div>`;
    const getContent = () => fragment.children[0].textContent;

    it("clears and refills a nested array followed by another item", () => {
      render([["a"], ["b"]])(fragment);

      render([[], ["b"]])(fragment);
      expect(getContent()).toBe("b");

      render([["c", "d"], ["b"]])(fragment);
      expect(getContent()).toBe("cdb");
    });

    it("replaces an emptied array with a value of another type", () => {
      render(["a"])(fragment);

      render([])(fragment);
      expect(getContent()).toBe("");

      render("text")(fragment);
      expect(getContent()).toBe("text");
    });
  });

  describe("nested array content expression", () => {
    const renderItem = (item) =>
      // prettier-ignore
      html`<span>${item}</span>`.key(item);
    const renderArray = (array) =>
      // prettier-ignore
      html`${array.map(renderItem)}`.key(array.join(''));
    const render = (items) => html`
      ${items && items.map(renderArray)} static value
    `;

    beforeEach(() => {
      render([[1, 2, 3], [4, 5, 6], [7]])(fragment);
    });

    it("renders a nested array", () => {
      expect(getArrayValues(fragment)).toEqual([
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
      ]);
    });

    it("removes a nested array", () => {
      render(false)(fragment);
      expect(fragment.lastChild.textContent.trim()).toBe("static value");
    });

    it("pops a nested array", () => {
      render([
        [1, 2, 3],
        [4, 5, 6],
      ])(fragment);
      expect(getArrayValues(fragment)).toEqual(["1", "2", "3", "4", "5", "6"]);
    });

    it("shifts a nested array", () => {
      render([[4, 5, 6], [7]])(fragment);
      expect(getArrayValues(fragment)).toEqual(["4", "5", "6", "7"]);
    });

    it("unshift a nested array", () => {
      render([[0, 1, 2], [1, 2, 3], [4, 5, 6], [7]])(fragment);
      expect(getArrayValues(fragment)).toEqual([
        "0",
        "1",
        "2",
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
      ]);
    });

    it("moves nested array", () => {
      render([[7], [4, 5, 6], [1, 2, 3]])(fragment);
      expect(getArrayValues(fragment)).toEqual([
        "7",
        "4",
        "5",
        "6",
        "1",
        "2",
        "3",
      ]);
    });

    it("re-uses nested array values", () => {
      const item = fragment.children[3];
      render([[4, 5, 6], [7]])(fragment);
      expect(fragment.children[0]).toBe(item);
    });
  });

  describe("multiple nested array content expression", () => {
    const render = (array) =>
      html`
        ${array.map((item) => {
          if (Array.isArray(item)) {
            return render(item);
          }
          return html` <span>${item}</span> `.key(item);
        })}
      `.key(array.join());

    beforeEach(() => {
      render([1, 2, [3, 4, [5, 6, [7, 8]]]])(fragment);
    });

    it("renders multiple nested arrays", () => {
      expect(getArrayValues(fragment)).toEqual([
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
      ]);
    });

    it("updates multiple nested arrays", () => {
      render([1, 2, [3, 4, 10, [[7, 8], 5, 1, 6]]])(fragment);
      expect(getArrayValues(fragment)).toEqual([
        "1",
        "2",
        "3",
        "4",
        "10",
        "7",
        "8",
        "5",
        "1",
        "6",
      ]);
    });

    it("clears root array and re-render elements", () => {
      const dataStart = [{ id: 1 }, { id: 2 }];
      const dataFiltered = [{ id: 1, children: [{ id: 3 }] }, { id: 2 }];
      const renderData = (item) =>
        html`
          <span>${item.id}</span>
          ${item.children && item.children.map(renderData)}
        `.key(item.id);

      const renderWrapper = (list) => html` ${list.map(renderData)} `;

      renderWrapper(dataFiltered)(fragment);
      renderWrapper(dataStart)(fragment);
      renderWrapper(dataFiltered)(fragment);
    });
  });

  describe("table", () => {
    it("should render table with rows", () => {
      const renderRow = (v) =>
        html`
          <tr>
            <td>${v}</td>
          </tr>
        `.key(v);
      const renderTable = html`
        <table>
          <tbody>
            ${[1, 2].map((v) => renderRow(v))}
            ${[3, 4].map((v) => renderRow(v))}
          </tbody>
        </table>
        <div class="${"test"}">${"text"}</div>
      `;

      renderTable(fragment);
      expect(fragment.children[0].querySelectorAll("td").length).toBe(4);
      expect(fragment.children[1].outerHTML).toBe(
        '<div class="test">text</div>',
      );
    });

    it("should render table with rows with attribute expression", () => {
      const renderRow = (v) =>
        html`
          <tr class="${{ test: true }}">
            ${html`<td>${v}</td>`}
          </tr>
        `.key(v);
      const renderTable = html`
        <table>
          <tbody>
            ${[1, 2].map((v) => renderRow(v))}
            ${[3, 4].map((v) => renderRow(v))}
          </tbody>
        </table>
      `;

      renderTable(fragment);
      expect(fragment.children[0].querySelectorAll("tr > td").length).toBe(4);
    });

    it("should render tbody inside of the table with class attribute", () => {
      const renderRow = (v) =>
        html`<tr>
          <td>${v}</td>
        </tr>`;

      const renderTable = html`
        <table>
          <tbody class="tbody >">
            ${[1, 2].map((v) => renderRow(v))}
            ${[3, 4].map((v) => renderRow(v))}
          </tbody>
        </table>
      `;

      renderTable(fragment);
      expect(fragment.children[0].querySelectorAll("td").length).toBe(4);
    });

    it("should render custom elements with table tag prefix", () => {
      define({ tag: "thead-element" });

      const render = (value, className) => html`
        <thead-element>${value}</thead-element>
        <div class="${className}"></div>
      `;

      render("content", "test")(fragment);

      expect(fragment.children[0].textContent).toBe("content");
      expect(fragment.children[1].getAttribute("class")).toBe("test");
    });

    it("should compile a template with a table followed by many attributed tags quickly", () => {
      // The table-mode detection regex must not backtrack exponentially when a table with a
      // quoted attribute is followed by tags with several quoted attributes (#313).
      const render = html`
        <table class="table">
          <tr>
            <td class="num">1</td>
          </tr>
        </table>
        <button class="a" title="1"></button
        ><button class="a" title="2"></button>
        <button class="a" title="3"></button
        ><button class="a" title="4"></button>
        <button class="a" title="5"></button
        ><button class="a" title="6"></button>
        <button class="a" title="7"></button
        ><button class="a" title="8"></button>
        <button class="a" title="9"></button
        ><button class="a" title="10"></button>
        <button class="a" title="11"></button
        ><button class="a" title="12"></button>
        <button class="a" title="13"></button
        ><button class="a" title="14"></button>
        <button class="a" title="15"></button
        ><button class="a" title="16"></button>
        <button class="a" title="17"></button
        ><button class="a" title="18"></button>
        <button class="a" title="19"></button
        ><button class="a" title="20"></button>
        <button class="a" title="21"></button
        ><button class="a" title="22"></button>
        <button class="a" title="23"></button
        ><button class="a" title="24"></button>
        <b>${"content"}</b>
      `;

      const start = performance.now();
      render(fragment);
      const elapsed = performance.now() - start;

      expect(fragment.querySelector("b").textContent).toBe("content");
      expect(fragment.querySelectorAll("button").length).toBe(24);
      expect(elapsed).toBeLessThan(1000);
    });

    it("should set single expression in <tr> element", () => {
      const render = html`
        <table>
          <tbody>
            <tr>
              ${"test"}
            </tr>
          </tbody>
        </table>
      `;

      render(fragment);
      expect(fragment.children[0].querySelector("tr").innerHTML.trim()).toBe(
        "test",
      );
    });

    it("should set multiple expression in <tr> element", () => {
      const render = html`
        <table>
          <tbody>
            <tr>
              ${"test 1"} ${"test 2"}
            </tr>
          </tbody>
        </table>
      `;

      render(fragment);
      expect(fragment.children[0].querySelector("tr").innerHTML.trim()).toBe(
        "test 1 test 2",
      );
    });

    it("should set multiple expressions in <tbody> element after closed table elements", () => {
      const renderRow = (v) =>
        html`<tr>
          <td>${v}</td>
        </tr>`;
      const render = html`
        <table>
          <thead>
            <tr>
              <th>header</th>
            </tr>
          </thead>
          <tbody>
            ${renderRow("one")} ${renderRow("two")}
          </tbody>
        </table>
        <div class="${"test"}">${"text"}</div>
      `;

      render(fragment);
      expect(fragment.querySelectorAll("tbody td").length).toBe(2);
      expect(fragment.children[1].outerHTML).toBe(
        '<div class="test">text</div>',
      );
    });

    it("should set multiple expressions in <tbody> element separated by a comment", () => {
      const renderRow = (v) =>
        html`<tr>
          <td>${v}</td>
        </tr>`;
      const render = html`
        <table>
          <thead>
            <tr>
              <th>header</th>
            </tr>
          </thead>
          <tbody>
            ${renderRow("one")}
            <!-- comment -->
            ${renderRow("two")}
          </tbody>
        </table>
        <div class="${"test"}">${"text"}</div>
      `;

      render(fragment);
      expect(fragment.querySelectorAll("tbody td").length).toBe(2);
      expect(fragment.children[1].outerHTML).toBe(
        '<div class="test">text</div>',
      );
    });

    it("should set expression after closed <td> in <tr> element", () => {
      const render = html`
        <table>
          <tbody>
            <tr>
              <td>one</td>
              ${html`<td>two</td>`}
            </tr>
          </tbody>
        </table>
      `;

      render(fragment);
      expect(getArrayValues(fragment.querySelector("tr"))).toEqual([
        "one",
        "two",
      ]);
    });

    it("should set attribute expression after expression in <td> element", () => {
      const render = html`
        <table>
          <tbody>
            <tr>
              <td>${"one"}<span class="${"two"}"></span></td>
            </tr>
          </tbody>
        </table>
      `;

      render(fragment);
      expect(fragment.querySelector("span").getAttribute("class")).toBe("two");
    });

    it("should set <td> inner element property", () => {
      const render = html`
        <table>
          <tbody>
            <tr>
              <td><div class=${"one"}>${"two"}</div></td>
            </tr>
          </tbody>
        </table>
      `;

      render(fragment);
      expect(fragment.children[0].querySelector("div.one").innerHTML).toBe(
        "two",
      );
    });
  });

  describe("element value expression", () => {
    const render = (value) => html` <div>${value}</div> `;

    let el1;
    let el2;

    beforeEach(() => {
      el1 = document.createElement("div");
      el1.textContent = "one";
      el2 = document.createElement("div");
      el2.textContent = "two";
    });

    it("renders an element", () => {
      render(el1)(fragment);
      expect(fragment.children[0].innerHTML).toEqual("<div>one</div>");
    });

    it("removes an element", () => {
      render(el1)(fragment);
      render()(fragment);

      expect(fragment.children[0].innerHTML).toEqual("");
    });

    it("replaces an element with another element", () => {
      render(el1)(fragment);
      render(el2)(fragment);

      expect(fragment.children[0].innerHTML).toEqual("<div>two</div>");
    });

    it("replaces an element with nested template", () => {
      render(el1)(fragment);
      // prettier-ignore
      render(html`<span>value</span>`)(fragment);

      expect(fragment.children[0].innerHTML).toEqual("<span>value</span>");
    });

    it("does not replace an element when it is the same", () => {
      render(el1)(fragment);
      render(el1)(fragment);

      expect(fragment.children[0].innerHTML).toEqual("<div>one</div>");
    });
  });

  describe("set helper", () => {
    it("uses value property from text input", () => {
      const render = html` <input type="text" oninput=${html.set("value")} /> `;
      render(fragment);

      const input = fragment.children[0];
      input.value = "John";
      dispatch(input, "input");

      expect(fragment.value).toBe("John");
    });

    it("uses value property from radio input", () => {
      const render = html`
        <input
          type="radio"
          name="val"
          onchange=${html.set("value")}
          value="one"
        />
        <input
          type="radio"
          name="val"
          onchange=${html.set("value")}
          value="two"
        />
      `;

      render(fragment);
      fragment.children[0].click();
      expect(fragment.value).toBe("one");

      fragment.children[1].click();
      expect(fragment.value).toBe("two");

      dispatch(fragment.children[1], "change");
      expect(fragment.value).toBe("two");
    });

    it("uses value property from checkbox input", () => {
      const render = html`
        <input type="checkbox" onchange=${html.set("value")} />
      `;

      render(fragment);
      fragment.children[0].click();
      expect(fragment.value).toBeTruthy();

      fragment.children[0].click();
      expect(fragment.value).toBeFalsy();
    });

    it("uses files property from file input", () => {
      const render = html`
        <input type="file" oncustomevent=${html.set("value")} />
      `;

      render(fragment);
      dispatch(fragment.children[0], "customevent");
      expect(fragment.value).toBeInstanceOf(FileList);
    });

    it("throws when set store model instance without property name", () => {
      expect(() => {
        html.set({});
      }).toThrow();
    });

    it("throws when set object instance, which is not a valid store model instance", () => {
      expect(() => {
        html.set({}, "value");
      }).toThrow();
    });

    it("set property of the store model instance", (done) => {
      const model = store.get({ value: "test" });

      const render = html`
        <input type="text" oninput=${html.set(model, "value")} />
      `;

      render(fragment);

      const input = fragment.children[0];
      input.value = "John";
      dispatch(input, "input");

      requestAnimationFrame(() => {
        store
          .pending(model)
          .then((nextModel) => {
            expect(nextModel).toEqual({ value: "John" });
          })
          .then(done);
      });
    });

    it("set multiple properties of the store model instance", (done) => {
      const Model = { value: "test", other: "test" };
      const model = store.get(Model);

      const render = html`
        <input type="text" oninput=${html.set(model, "value")} value="John" />
        <input type="text" oninput=${html.set(model, "other")} value="Smith" />
      `;

      render(fragment);

      dispatch(fragment.children[0], "input");
      dispatch(fragment.children[1], "input");

      requestAnimationFrame(() => {
        expect(store.get(Model)).toEqual({ value: "John", other: "Smith" });
        done();
      });
    });

    it("set nested property of the store model instance", (done) => {
      const model = store.get({ nested: { value: "test" } });

      const render = html`
        <input type="text" oninput=${html.set(model, "nested.value")} />
      `;

      render(fragment);

      const input = fragment.children[0];
      input.value = "John";
      dispatch(input, "input");

      requestAnimationFrame(() => {
        store
          .pending(model)
          .then((nextModel) => {
            expect(nextModel).toEqual({ nested: { value: "John" } });
          })
          .then(done);
      });
    });

    it("reset store model instance by setting null", (done) => {
      const model = store.get({ value: "test" });

      store
        .set(model, { value: "other" })
        .then((nextModel) => {
          const render = html`
            <button type="text" onclick=${html.set(nextModel, null)}></button>
          `;

          render(fragment);
          fragment.children[0].click();

          return store.pending(nextModel).then((finalModel) => {
            expect(finalModel).toEqual({ value: "test" });
          });
        })
        .then(done);
    });

    it("set custom value", () => {
      const render = html`
        <input type="text" oninput=${html.set("value", undefined)} />
      `;
      render(fragment);

      const input = fragment.children[0];
      dispatch(input, "input");

      expect(fragment.value).toBe(undefined);
    });

    it("uses value from event detail.value", () => {
      const render = html` <div oncustomevent=${html.set("value")} /> `;
      render(fragment);
      const div = fragment.children[0];
      dispatch(div, "customevent", { detail: { value: "test" } });

      expect(fragment.value).toBe("test");
    });

    it("saves callback in the cache", () => {
      expect(html.set("value")).toBe(html.set("value"));
      expect(html.set("value")).not.toBe(html.set("otherValue"));
    });

    it("throws if property name is not set", () => {
      expect(() => html.set(undefined)).toThrow();
    });
  });

  describe("promise value", () => {
    const render = (value) => html`${value}`;
    const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

    it("renders resolved template", async () => {
      render(Promise.resolve(html`<div>one</div>`))(fragment);
      expect(fragment.innerHTML).toBe("");

      await tick();
      expect(fragment.children[0].textContent).toBe("one");
    });

    it("renders resolved primitive and array values", async () => {
      render(Promise.resolve("text"))(fragment);
      await tick();
      expect(fragment.innerHTML).toBe("text");

      render(Promise.resolve(["a", "b"]))(fragment);
      await tick();
      expect(fragment.innerHTML).toBe("ab");

      render(Promise.resolve(0))(fragment);
      await tick();
      expect(fragment.innerHTML).toBe("0");
    });

    it("keeps previous content until the promise resolves", async () => {
      render("one")(fragment);
      expect(fragment.innerHTML).toBe("one");

      let resolve;
      render(new Promise((r) => (resolve = r)))(fragment);
      expect(fragment.innerHTML).toBe("one");

      resolve(html`<div>two</div>`);
      await tick();
      expect(fragment.children[0].textContent).toBe("two");
    });

    it("reuses DOM element between resolved templates", async () => {
      const renderItem = (value) => html`<div>${value}</div>`;

      render(Promise.resolve(renderItem("one")))(fragment);
      await tick();
      const el = fragment.children[0];

      render(Promise.resolve(renderItem("two")))(fragment);
      await tick();

      expect(fragment.children[0]).toBe(el);
      expect(el.textContent).toBe("two");
    });

    it("clears resolved content when the next value is a different type", async () => {
      render(Promise.resolve(html`<div>one</div>`))(fragment);
      await tick();
      expect(fragment.children.length).toBe(1);

      render("text")(fragment);
      expect(fragment.innerHTML).toBe("text");

      render(Promise.resolve(["a", "b"]))(fragment);
      await tick();
      expect(fragment.innerHTML).toBe("ab");

      render(Promise.resolve(null))(fragment);
      await tick();
      expect(fragment.innerHTML).toBe("");
    });

    it("ignores stale promise when a newer promise is set", async () => {
      let resolveFirst;
      render(new Promise((r) => (resolveFirst = r)))(fragment);
      render(Promise.resolve("two"))(fragment);

      await tick();
      expect(fragment.innerHTML).toBe("two");

      resolveFirst("one");
      await tick();
      expect(fragment.innerHTML).toBe("two");
    });

    it("ignores pending promise when a plain value is set", async () => {
      let resolveFirst;
      render(new Promise((r) => (resolveFirst = r)))(fragment);
      render("two")(fragment);
      expect(fragment.innerHTML).toBe("two");

      resolveFirst(html`<div>one</div>`);
      await tick();
      expect(fragment.innerHTML).toBe("two");
    });

    it("supports promises as array items", async () => {
      render([Promise.resolve("a"), "b", Promise.resolve(html`<div>c</div>`)])(
        fragment,
      );
      await tick();
      expect(fragment.innerHTML).toBe("ab<div>c</div>");
    });
  });

  describe("resolve helper", () => {
    const render = (promise, value, placeholder) => html`
      ${html.resolve(
        promise.then(() => html` <div>${value}</div> `),
        placeholder,
      )}
    `;

    it("reuses DOM element", (done) => {
      const promise = Promise.resolve();
      render(promise, "one")(fragment);

      setTimeout(() => {
        const el = fragment.children[0];

        render(promise, "two")(fragment);

        setTimeout(() => {
          expect(fragment.children[0].textContent).toBe("two");
          expect(fragment.children[0]).toBe(el);
          done();
        }, 100);
      }, 100);
    });

    it("shows placeholder after delay", (done) => {
      render(
        new Promise((resolve) => setTimeout(resolve, 500)),
        "value",
        html` <div>loading...</div> `,
      )(fragment);

      setTimeout(() => {
        expect(fragment.children[0].textContent).toBe("loading...");

        setTimeout(() => {
          expect(fragment.children[0].textContent).toBe("value");
          done();
        }, 250);
      }, 300);
    });

    it("cancel render previous value", (done) => {
      render(Promise.resolve(), "one", html` <div>loading...</div> `)(fragment);
      render(Promise.resolve(), "two")(fragment);

      requestAnimationFrame(() => {
        expect(fragment.children[0].textContent).toBe("two");
        done();
      });
    });

    it("supports passing values", (done) => {
      const promise = Promise.resolve(["a", "b"]);
      // prettier-ignore
      const flush = html`${html.resolve(promise)}`;

      flush(fragment);

      Promise.resolve().then(() => {
        expect(fragment.innerHTML).toBe("ab");
        done();
      });
    });
  });

  describe("transition helper", () => {
    let el;

    beforeEach(() => {
      el = document.createElement("div");
      document.body.appendChild(el);
    });

    afterEach(async () => {
      document.body.removeChild(el);

      // The helper keeps the current transition in the module scope, so it must
      // be drained here - otherwise it leaks into the next test and changes
      // how many times the "already in progress" warning is triggered
      const { instance } = html.transition;
      if (instance) await instance.finished.catch(() => {});
    });

    it("should render component", () => {
      const spy = jasmine.createSpy("transition callback");

      define({
        tag: "test-html-transition-deep",
        render: () => html`<div>Hello</div>`,
      });

      define({
        tag: "test-html-transition",
        value: "test",
        render: ({ value }) =>
          html`
            <template layout>
              <div>${value}</div>
              <test-html-transition-deep></test-html-transition-deep>
            </template>
          `.use((...args) => {
            spy();
            return html.transition(...args);
          }),
      });

      html`<test-html-transition></test-html-transition>`(el);

      return resolveTimeout(() => {
        expect(el.children[0].children[0].innerHTML).toEqual("test");
        expect(el.children[0].children[1].innerHTML).toEqual(
          "<div>Hello</div>",
        );
        expect(spy).toHaveBeenCalledTimes(1);
      });
    });

    if (document.startViewTransition) {
      it("warns if try to start transition while another is in progress", () => {
        spyOn(console, "warn");

        html`
          <test-html-transition></test-html-transition>
          <test-html-transition></test-html-transition>
        `(el);

        return resolveTimeout(() => {
          // The first element starts the transition, so only the second one
          // hits the "already in progress" branch
          expect(console.warn).toHaveBeenCalledTimes(1);
        });
      });
    }
  });

  describe("style method", () => {
    const render = () => html`<div>content</div>`;

    it("adds single style with text content", () => {
      const container = fragment.attachShadow({ mode: "open" });

      render().style("div { color: red }")(fragment, container);

      expect(getComputedStyle(container.children[0]).color).toBe(
        "rgb(255, 0, 0)",
      );
    });

    it("adds multiple styles with text content", () => {
      render().style(
        "div { color: red }",
        "div { padding-top: 20px }",
      )(fragment);

      expect(getComputedStyle(fragment.shadowRoot.children[0]).color).toBe(
        "rgb(255, 0, 0)",
      );
      expect(getComputedStyle(fragment.shadowRoot.children[0]).paddingTop).toBe(
        "20px",
      );
    });

    it("adds multiple styles with text content by multiple call", () => {
      render().style("div { color: red }").style("div { padding-top: 20px }")(
        fragment,
      );

      expect(getComputedStyle(fragment.shadowRoot.children[0]).color).toBe(
        "rgb(255, 0, 0)",
      );
      expect(getComputedStyle(fragment.shadowRoot.children[0]).paddingTop).toBe(
        "20px",
      );
    });

    it("adds styles to the shadowRoot by adoptedStyleSheets or style tags", (done) => {
      render().style("div { color: red }")(fragment);

      setTimeout(() => {
        expect(getComputedStyle(fragment.shadowRoot.children[0]).color).toBe(
          "rgb(255, 0, 0)",
        );

        html`<div>content</div>`(fragment);
        return setTimeout(() => {
          expect(getComputedStyle(fragment.shadowRoot.children[0]).color).toBe(
            "rgb(0, 0, 0)",
          );

          expect(fragment.shadowRoot.children.length).toBe(1);
          done();
        }, 500);
      }, 500);
    });

    it("adds styles by style tags to the element", (done) => {
      render().style("div { color: red }", false)(fragment, fragment);

      getComputedStyle(fragment.children[0]);

      setTimeout(() => {
        expect(fragment.children.length).toBe(2);
        expect(getComputedStyle(fragment.children[0]).color).toBe(
          "rgb(255, 0, 0)",
        );

        render().style("div { color: red }", false)(fragment, fragment);
        render().style("div { color: blue; }")(fragment, fragment);

        expect(fragment.children.length).toBe(2);
        expect(getComputedStyle(fragment.children[0]).color).toBe(
          "rgb(0, 0, 255)",
        );

        render()(fragment, false);

        expect(getComputedStyle(fragment.children[0]).color).toBe(
          "rgb(0, 0, 0)",
        );

        expect(fragment.children.length).toBe(1);

        done();
      }, 500);
    });

    it("replaces styles by style tag when template changes for element", () => {
      render().style("div { color: red }")(fragment, fragment);
      html`<div>content two</div>`.style("div { color: blue; }")(
        fragment,
        fragment,
      );

      return resolveTimeout(() => {
        expect(getComputedStyle(fragment.children[0]).color).toBe(
          "rgb(0, 0, 255)",
        );
      });
    });

    it("replaces styles by style tag when template changes for content", () => {
      html`${html`<div>content</div>`.style("div { color: red }")}`(
        fragment,
        fragment.attachShadow({ mode: "open" }),
      );
      html`${html`<div>content two</div>`.style("div { color: blue; }")}`(
        fragment,
        fragment.shadowRoot,
      );

      return resolveTimeout(() => {
        expect(getComputedStyle(fragment.shadowRoot.children[0]).color).toBe(
          "rgb(0, 0, 255)",
        );
      });
    });

    it("removes previous styles when styles change", () => {
      const update = (...styles) => {
        render().style(...styles)(fragment);
        return getComputedStyle(fragment.shadowRoot.children[0]);
      };

      expect(update("div { padding-top: 20px }").paddingTop).toBe("20px");
      expect(update("div { color: red }").paddingTop).toBe("0px");

      update("div { color: red }", "div { padding-top: 20px }");
      expect(update("div { color: red }").paddingTop).toBe("0px");
    });

    it("keeps styles in the element when template with the same styles changes", () => {
      const css = "div { color: red }";
      render().style(css)(fragment, fragment);
      html`<div>content two</div>`.style(css)(fragment, fragment);

      expect(fragment.querySelectorAll("style").length).toBe(1);

      html`<div>content three</div>`(fragment, fragment);
      expect(fragment.querySelectorAll("style").length).toBe(0);
    });

    it("uses single style tag when nested template updates", () => {
      const update = (value, ...styles) => {
        html`<div>${html`<p>${value}</p>`.style(...styles)}</div>`(fragment);
        return Array.from(fragment.querySelectorAll("style"));
      };

      const [styleEl] = update("one", "p { color: red }");

      expect(update("two", "p { color: red }")).toEqual([styleEl]);
      expect(update("two", "p { color: blue }")).toEqual([styleEl]);
      expect(styleEl.textContent).toBe("p { color: blue }");
    });

    it("removes style tags with nested templates", () => {
      const item = (id) =>
        html`
          <p>${id}</p>
          <!-- comment -->
        `.style("p { color: red }");
      const update = (value) => {
        html`<div>${value}</div>`(fragment);
        return fragment.querySelectorAll("style").length;
      };

      expect(update(item(1))).toBe(1);
      expect(update(null)).toBe(0);
      expect(update([item(1).key(1), item(2).key(2)])).toBe(2);
      expect(update([item(2).key(2)])).toBe(1);
      expect(update(html`${item(1)}`)).toBe(1);
      expect(update(html`<p></p>`)).toBe(0);
    });

    it("adds style tag to nested template with a comment at the end", () => {
      html`<div>
        ${html`<p></p>
          <!-- comment -->`.style("p { color: red }")}
      </div>`(fragment);

      expect(fragment.querySelectorAll("style").length).toBe(1);
    });

    it("keeps styles of a node value when it is removed and added again", () => {
      const el = document.createElement("div");
      html`<p>content</p>`.style("p { color: red }")(el, el);

      const update = (value) => html`<div>${value}</div>`(fragment);
      update(el);
      update(null);
      update(el);

      expect(el.querySelectorAll("style").length).toBe(1);
    });

    it("adds style tag again when the last element replaces its content", () => {
      const update = (value) =>
        html`<div title="${value}">
          ${html`<p innerHTML="${"content"}"></p>`.style("p { color: red }")}
        </div>`(fragment);

      update("one");
      update("two");

      expect(fragment.querySelectorAll("style").length).toBe(1);
    });

    if (document.adoptedStyleSheets) {
      it("does not replace adoptedStyleSheets array when styles are equal", () => {
        const externalStyleSheet = new CSSStyleSheet();
        fragment.attachShadow({ mode: "open" });
        fragment.shadowRoot.adoptedStyleSheets = [externalStyleSheet];

        render().style("div { color: red }")(fragment);
        const adoptedStyleSheets = fragment.shadowRoot.adoptedStyleSheets;

        render().style("div { color: red }")(fragment);

        expect(fragment.shadowRoot.adoptedStyleSheets[0]).toBe(
          externalStyleSheet,
        );
        expect(fragment.shadowRoot.adoptedStyleSheets[1]).toBe(
          adoptedStyleSheets[1],
        );
      });

      it("replaces adoptedStyleSheets array when styles are not equal", () => {
        const externalStyleSheet = new CSSStyleSheet();
        fragment.attachShadow({ mode: "open" });
        fragment.shadowRoot.adoptedStyleSheets = [externalStyleSheet];

        render().style("div { color: red }")(fragment);
        const StyleSheet = fragment.shadowRoot.adoptedStyleSheets[0];

        render().style("div { color: blue }")(fragment);

        expect(fragment.shadowRoot.adoptedStyleSheets[0]).toBe(
          externalStyleSheet,
        );
        expect(fragment.shadowRoot.adoptedStyleSheets[1]).not.toBe(StyleSheet);
      });

      it("adds styles using CSSStyleSheet instance", () => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync("div { color: red }");

        render().style(sheet)(fragment);

        expect(getComputedStyle(fragment.shadowRoot.children[0]).color).toBe(
          "rgb(255, 0, 0)",
        );
      });
    }
  });

  describe("css method", () => {
    const render = () => html` <div>content</div> `;

    it("adds styles with text content", () => {
      const container = fragment.attachShadow({ mode: "open" });

      render().css`div { color: red }`(fragment, container);

      expect(getComputedStyle(container.children[0]).color).toBe(
        "rgb(255, 0, 0)",
      );
    });

    it("adds styles with text content with an expression", () => {
      const container = fragment.attachShadow({ mode: "open" });

      render()
        .css`div { color: ${"red"}; border-width: ${0}${undefined}px; } div { padding-top: 20px; }`(
        fragment,
        container,
      );
      const computedStyle = getComputedStyle(container.children[0]);

      expect(computedStyle.color).toBe("rgb(255, 0, 0)");
      expect(computedStyle.borderWidth).toBe("0px");
      expect(computedStyle.paddingTop).toBe("20px");
    });

    it("adds multiple styles with text content", () => {
      const container = fragment.attachShadow({ mode: "open" });

      render().css`div { color: red }`.css`div { padding-top: 20px }`(
        fragment,
        container,
      );

      expect(getComputedStyle(container.children[0]).color).toBe(
        "rgb(255, 0, 0)",
      );
      expect(getComputedStyle(container.children[0]).paddingTop).toBe("20px");
    });

    it("adds styles with nested template", () => {
      html`<div>${html`content`.css`div { color: red }`}</div>`(
        fragment,
        fragment.attachShadow({ mode: "open" }),
      );

      expect(getComputedStyle(fragment.shadowRoot.children[0]).color).toBe(
        "rgb(255, 0, 0)",
      );
    });
  });

  describe("use external element with shadowRoot", () => {
    class TestExternalElement extends HTMLElement {
      constructor() {
        super();
        const shadowRoot = this.attachShadow({ mode: "open" });
        shadowRoot.innerHTML = `
          <div>test</div>
          <slot></slot>
        `;
      }
    }

    customElements.define("test-external-element", TestExternalElement);

    const render = (value) => html`
      <test-external-element>${value}</test-external-element>
    `;

    it("renders external element with slotted value", (done) => {
      const el = document.createElement("div");
      el.attachShadow({ mode: "open" });

      document.body.appendChild(el);

      render(0)(el, el.shadowRoot);

      setTimeout(() => {
        expect(el.shadowRoot.children[0].innerHTML).toBe("0");
        document.body.removeChild(el);
        done();
      }, 100);
    });
  });

  describe("use method", () => {
    it("runs a plugin function with a template", () => {
      const spy1 = jasmine.createSpy("plugin");
      const spy2 = jasmine.createSpy("plugin");

      const render = html`<div>content</div>`
        .use((fn) => {
          spy1();
          return fn;
        })
        .use((fn) => {
          spy2();
          return fn;
        });

      render(fragment);

      expect(spy1).toHaveBeenCalledTimes(1);
      expect(spy2).toHaveBeenCalledTimes(1);
      expect(fragment.children[0].innerHTML).toBe("content");
    });
  });

  describe("svg element", () => {
    it("sets attribute from an expression", () => {
      const render = html` <svg viewBox="${"0 0 100 100"}"></svg> `;
      render(fragment);

      expect(fragment.children[0].getAttribute("viewBox")).toBe("0 0 100 100");
    });

    it("sets attribute from string with an expression", () => {
      const render = html` <svg viewBox="0 0 ${"100"} ${"100"}"></svg> `;
      render(fragment);

      expect(fragment.children[0].getAttribute("viewBox")).toBe("0 0 100 100");
    });

    it("sets attribute of a nested svg element from an expression", () => {
      const render = html`
        <svg viewBox="0 0 100 100">
          <rect x="${10}" width="${20}"></rect>
          <polyline points="${"0,0 10,10"}"></polyline>
        </svg>
      `;
      render(fragment);

      const rect = fragment.querySelector("rect");
      expect(rect.getAttribute("x")).toBe("10");
      expect(rect.getAttribute("width")).toBe("20");
      expect(fragment.querySelector("polyline").getAttribute("points")).toBe(
        "0,0 10,10",
      );
    });
  });
});
