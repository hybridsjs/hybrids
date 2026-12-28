import { define, html, router } from "../../src/index.js";
import { constructors } from "../../src/define.js";
import { resolveTimeout } from "../helpers.js";

function hybrids(el) {
  return constructors.get(el.constructor);
}

const browserUrl = window.location.pathname;

describe("router:", () => {
  let ChildView;
  let OtherChildView;
  let OtherChildWithLongerUrl;
  let OtherChildWithSharedUrl;
  let NestedViewOne;
  let NestedViewTwo;
  let Dialog;
  let Dialog2;
  let MultipleView;
  let MultipleViewWithUrl;
  let host;
  let RootView;

  afterAll(() => {
    window.history.replaceState(null, "", browserUrl);
  });

  beforeEach(() => {
    return resolveTimeout(() => {});
  });

  it("throws for wrong arguments", () => {
    const el = document.createElement("div");
    expect(() => router().connect(el)).toThrow();
    expect(() => router(() => "test").connect(el)).toThrow();
  });

  it("throws when views have circular reference", () => {
    let A;

    const B = define({
      [router.connect]: { stack: () => [A] },
      tag: "test-router-circular-b",
    });

    A = define({
      [router.connect]: { stack: [B] },
      tag: "test-router-circular-a",
    });

    const el = document.createElement("div");
    expect(() => router([A]).connect(el)).toThrow();
  });

  it("throws when view is not defined", () => {
    const NotDefine = { tag: "test-router-not-define" };
    expect(() => {
      router([NotDefine]).connect(document.createElement("div"));
    }).toThrow();
  });

  it("throws when dialog has 'url' option", () => {
    expect(() =>
      router([
        define({
          [router.connect]: { dialog: true, url: "/home" },
          tag: "test-router-dialog-throw",
        }),
      ]).connect(document.createElement("div")),
    ).toThrow();
  });

  it("throws when view 'url' option is not a string", () => {
    expect(() =>
      router([
        define({
          [router.connect]: { url: true },
          tag: "test-router-url-throw",
        }),
      ]).connect(document.createElement("div")),
    ).toThrow();
  });

  it("throws when dialog has 'stack' option", () => {
    expect(() =>
      router([
        define({
          [router.connect]: { dialog: true, stack: [] },
          tag: "test-router-dialog-throw",
        }),
      ]).connect(document.createElement("div")),
    ).toThrow();
  });

  it("throws when view does not support browser url option", () => {
    expect(() =>
      router([
        define({
          [router.connect]: { url: "/test?open" },
          tag: "test-router-url-throw",
        }),
      ]).connect(document.createElement("div")),
    ).toThrow();
  });

  it("throws when url parameter is not writable", () => {
    expect(() =>
      router([
        define({
          [router.connect]: { url: "/test/:value" },
          tag: "test-router-url-not-writable",
          value: () => "computed",
        }),
      ]).connect(document.createElement("div")),
    ).toThrowError(/'value' parameter from the url is not writable/);
  });

  it("throws when url option duplicates parameter in pathname", () => {
    expect(() =>
      router([
        define({
          [router.connect]: { url: "/test/:asd/:asd" },
          tag: "test-router-url-throw",
        }),
      ]).connect(document.createElement("div")),
    ).toThrow();
  });

  it("throws when url option duplicates parameter in search params", () => {
    expect(() =>
      router([
        define({
          [router.connect]: { url: "/test/:asd?asd" },
          tag: "test-router-url-throw",
        }),
      ]).connect(document.createElement("div")),
    ).toThrow();
  });

  it("throws for more than one nested router in the definition", () => {
    const NestedView = define({ tag: "test-router-nested-root-nested-view" });
    define({
      tag: "test-router-app",
      views: router([
        define({
          tag: "test-router-nested-root-view",
          nested: router([NestedView]),
          nestedTwo: router([NestedView]),
        }),
      ]),
    });
    const el = document.createElement("test-router-app");
    el.connectedCallback();

    return Promise.resolve().then(() => {
      expect(el.views).toEqual([]);
    });
  });

  it("throws for nested router defined inside of the dialog view", () => {
    const NestedView = define({ tag: "test-router-nested-root-nested-view" });
    const DialogView = define({
      [router.connect]: {
        dialog: true,
      },
      tag: "test-router-nested-dialog-view",
      nested: router([NestedView]),
    });
    define({
      tag: "test-router-app",
      views: router([
        define({
          [router.connect]: { stack: [DialogView] },
          tag: "test-router-nested-root-view",
          nested: router([NestedView]),
        }),
      ]),
    });
    const el = document.createElement("test-router-app");
    el.connectedCallback();

    return Promise.resolve().then(() => {
      expect(el.views).toEqual([]);
    });
  });

  it("throws when parent view has 'url' option", () => {
    const NestedView = define({ tag: "test-router-nested-root-nested-view" });
    define({
      tag: "test-router-app",
      views: router([
        define({
          [router.connect]: {
            url: "/",
          },
          tag: "test-router-nested-root-view",
          nested: router([NestedView]),
        }),
      ]),
    });
    const el = document.createElement("test-router-app");
    el.connectedCallback();

    return Promise.resolve().then(() => {
      expect(el.views).toEqual([]);
    });
  });

  it("throws when global parameter is not defined", () => {
    define({
      tag: "test-router-app",
      views: router(
        [
          define({
            tag: "test-router-nested-root-view",
          }),
        ],
        { params: ["global"] },
      ),
    });
    const el = document.createElement("test-router-app");
    el.connectedCallback();

    return Promise.resolve().then(() => {
      expect(el.views).toEqual([]);
    });
  });

  it("uses push navigation to view with multiple parents", () => {
    const Target = define({
      tag: "test-router-view-multiple-parents-target",
    });

    const A = define({
      tag: "test-router-view-multiple-parents-a",
      [router.connect]: {
        stack: [Target],
      },
      render: () => html` <a href="${router.url(B)}"></a> `,
    });

    const B = define({
      tag: "test-router-view-multiple-parents-b",
      [router.connect]: {
        stack: [Target],
      },
      render: () => html` <a href="${router.url(Target)}"></a> `,
    });

    define({
      tag: "test-router-view-multiple-parents",
      stack: router([A, B]),
      render: ({ stack }) => html`${stack}`,
    });

    const el = document.createElement("test-router-view-multiple-parents");
    document.body.appendChild(el);

    return resolveTimeout(() => {
      el.querySelector("a").click();
      return resolveTimeout(() => {
        el.querySelector("a").click();

        return resolveTimeout(() => {
          expect(history.state.length).toBe(2);
          document.body.removeChild(el);
        });
      });
    });
  });

  it("saves parameters of the view displayed below the dialog", () => {
    const Dialog = define({
      tag: "test-router-params-below-dialog-dialog",
      [router.connect]: { dialog: true },
    });

    const View = define({
      tag: "test-router-params-below-dialog-view",
      [router.connect]: { stack: [Dialog] },
      value: "",
      render: () => html`<a href="${router.url(Dialog)}"></a>`,
    });

    define({
      tag: "test-router-params-below-dialog",
      stack: router([View]),
      render: ({ stack }) => html`${stack}`,
    });

    window.history.replaceState(null, "", browserUrl);

    const el = document.createElement("test-router-params-below-dialog");
    document.body.appendChild(el);

    return resolveTimeout(() => {
      el.querySelector("a").click();

      return resolveTimeout(() => {
        const [view, dialog] = el.children;
        expect(hybrids(dialog)).toBe(Dialog);

        view.value = "test";

        return resolveTimeout(() => {
          expect(window.history.state).toEqual([
            { id: Dialog.tag, params: {} },
            { id: View.tag, params: { value: "test" } },
          ]);

          document.body.removeChild(el);
        });
      });
    });
  });

  it("saves parameters of the view from the deeply nested router", () => {
    const View = define({
      tag: "test-router-deep-nested-params-view",
      value: "",
    });

    const Nested = define({
      tag: "test-router-deep-nested-params-nested",
      views: router([View]),
      render: ({ views }) => html`${views}`,
    });

    const Root = define({
      tag: "test-router-deep-nested-params-root",
      views: router([Nested]),
      render: ({ views }) => html`${views}`,
    });

    define({
      tag: "test-router-deep-nested-params",
      views: router([Root]),
      render: ({ views }) => html`${views}`,
    });

    window.history.replaceState(null, "", browserUrl);

    const el = document.createElement("test-router-deep-nested-params");
    document.body.appendChild(el);

    return resolveTimeout(() => {
      el.querySelector(View.tag).value = "test";

      return resolveTimeout(() => {
        expect(window.history.state).toEqual([
          {
            id: Root.tag,
            params: {},
            nested: {
              id: Nested.tag,
              params: {},
              nested: { id: View.tag, params: { value: "test" } },
            },
          },
        ]);

        document.body.removeChild(el);
      });
    });
  });

  if (document.startViewTransition) {
    it("restores layout after the view transition is ready", () => {
      const Other = define({ tag: "test-router-view-transition-other" });

      const Home = define({
        tag: "test-router-view-transition-home",
        [router.connect]: { stack: [Other] },
        render: () => html`<a href="${router.url(Other)}"></a>`,
      });

      define({
        tag: "test-router-view-transition",
        stack: router([Home]),
        render: ({ stack }) => html`${stack}`.use(html.transition),
      });

      window.history.replaceState(null, "", browserUrl);

      const el = document.createElement("test-router-view-transition");
      document.body.appendChild(el);

      return resolveTimeout(async () => {
        // The initial render also runs a transition - wait until it is done,
        // so the navigation below starts a new one
        await html.transition.instance?.finished;

        const order = [];
        const startViewTransition = document.startViewTransition;

        spyOn(document, "startViewTransition").and.callFake((callback) => {
          const viewTransition = startViewTransition.call(document, callback);
          viewTransition.ready.then(() => order.push("ready"));
          return viewTransition;
        });
        spyOn(HTMLElement.prototype, "focus").and.callFake(() =>
          order.push("focus"),
        );

        el.querySelector("a").click();

        return resolveTimeout(async () => {
          expect(hybrids(el.children[0])).toBe(Other);
          expect(order).toEqual(["ready", "focus"]);

          document.body.removeChild(el);
          await html.transition.instance?.finished;
        });
      });
    });
  }

  describe("test app", () => {
    beforeAll(() => {
      NestedViewTwo = define({
        [router.connect]: {
          url: "/nested/:value/test?param",
        },
        tag: "test-router-nested-view-two",
        value: "1",
        param: false,
      });

      define({
        tag: "test-router-nested-component",
        scroll: {
          value: undefined,
          connect(_) {
            const el = _.render().children[0];
            el.scrollTop = 100;
            el.scrollLeft = 100;
          },
        },
        render: () => html`
          <div class="overflow" style="height: 100px; overflow: scroll">
            <div style="height: 300px"></div>
          </div>
        `,
      });

      NestedViewOne = define({
        [router.connect]: {
          stack: [NestedViewTwo],
        },
        tag: "test-router-nested-view-one",
        globalA: "",
        globalC: "",
        render: () => html`
          <test-router-nested-component></test-router-nested-component>
          <a
            href="${router.url(NestedViewTwo, { value: "1" })}"
            id="NestedViewTwo"
            >NestedViewTwo</a
          >
        `,
      });

      OtherChildView = define({
        [router.connect]: { url: "/other_url_child" },
        param: false,
        tag: "test-router-other-child-view",
        render: () => html`
          <a href="${router.url(MultipleView)}" id="MultipleViewFromOtherChild"
            >MultipleViewFromOtherChild</a
          >
        `,
      });

      OtherChildWithSharedUrl = define({
        [router.connect]: {
          url: "/a/:value",
        },
        value: "",
        tag: "test-router-other-child-with-shared-url",
      });

      OtherChildWithLongerUrl = define({
        [router.connect]: { url: "/a/:value/other" },
        value: "",
        tag: "test-router-other-child-view-longer",
      });

      ChildView = define({
        [router.connect]: {
          stack: [
            OtherChildWithSharedUrl,
            OtherChildWithLongerUrl,
            OtherChildView,
          ],
        },
        tag: "test-router-child-view",
        globalA: "",
        globalC: "value",
        views: router([NestedViewOne], { params: ["globalC"] }),
        render: ({ views }) => html`
          ${views}
          <a href="${router.url(RootView)}" id="RootView">RootView</a>
          <a
            href="${router.url(RootView, { scrollToTop: true })}"
            id="RootViewScrollToTop"
          >
            RootView with scroll to top
          </a>
          <a href="${router.url(OtherChildView)}" id="OtherChildView"
            >OtherChildView</a
          >
          <a href="${router.url(MultipleView)}" id="MultipleViewFromChild"
            >MultipleViewFromChild</a
          >
        `,
      });

      Dialog2 = define({
        [router.connect]: { dialog: true },
        tag: "test-router-dialog2",
        param: 1,
        render: () => html`<a href="${router.backUrl()}" id="Dialog2Back"></a>`,
      });

      Dialog = define({
        [router.connect]: { dialog: true },
        tag: "test-router-dialog",
        param: 1,
        render: () => html`
          <a href="${router.currentUrl({ param: 2 })}" id="DialogCurrent"
            >DialogCurrent</a
          >
          <a href="${router.url(Dialog2)}" id="Dialog2"></a>
        `,
      });

      MultipleView = define({
        [router.connect]: {
          multiple: true,
        },
        value: "",
        param: 0,
        tag: "test-router-multiple-view",
        render: () => html`
          <a href="${router.currentUrl()}" id="MultipleViewCurrent"
            >MultipleViewCurrent</a
          >
          <a
            href="${router.currentUrl({ param: 2 })}"
            id="MultipleViewCurrentOther"
            >MultipleViewCurrentOther</a
          >
        `,
      });

      MultipleViewWithUrl = define({
        [router.connect]: {
          multiple: true,
          url: "/multiple/:value/test?param",
        },
        value: "",
        param: 0,
        tag: "test-router-multiple-with-url-view",
        render: () => html`
          <a href="${router.currentUrl()}" id="MultipleViewCurrent"
            >MultipleViewCurrent</a
          >
          <a
            href="${router.currentUrl({ param: 2 })}"
            id="MultipleViewCurrentOther"
            >MultipleViewCurrentOther</a
          >
          <a
            href="${router.currentUrl({ value: "other" })}"
            id="MultipleViewCurrentOtherPath"
            >MultipleViewCurrentOtherPath</a
          >
        `,
      });

      function delayWithPromise(_, event) {
        router.resolve(event, Promise.resolve());
      }

      RootView = define({
        [router.connect]: {
          stack: [
            ChildView,
            MultipleView,
            MultipleViewWithUrl,
            Dialog,
            Dialog2,
          ],
        },
        tag: "test-router-root-view",
        globalB: "",
        objectParam: undefined,
        render: () => html`
          <a href="${router.url(ChildView)}" id="ChildView">Child</a>
          <a href="${router.url(Dialog)}" id="Dialog">Dialog</a>
          <a href="${router.currentUrl({ scrollToTop: true })}" id="RootView">
            RootView
          </a>
          <a
            href="${router.url(ChildView)}"
            onclick="${delayWithPromise}"
            id="ChildViewDelayed"
          >
            Child
          </a>
          <a
            href="${router.url(OtherChildView)}"
            onclick="${delayWithPromise}"
            id="OtherChildViewDelayed"
          >
            OtherChild
          </a>

          <a
            href="${router.url(MultipleView, { value: "test", param: 1 })}"
            id="MultipleView"
          >
            MultipleView
          </a>
          <a
            href="${router.url(MultipleViewWithUrl, {
              value: "test",
              param: 1,
            })}"
            id="MultipleViewWithUrl"
          >
            MultipleViewWithUrl
          </a>

          <form id="form-with-outer-action">
            <button type="submit"></button>
          </form>

          <form id="form-with-action" action="${router.url(ChildView)}">
            <button type="submit"></button>
          </form>

          <form
            id="form-with-resolve"
            onsubmit="${delayWithPromise}"
            action="${router.url(OtherChildView)}"
          >
            <button type="submit"></button>
          </form>

          <div id="overflow" style="height: 100px; overflow: scroll">
            <div style="height: 300px"></div>
          </div>
          <input id="input" />
        `,
      });

      define({
        tag: "test-router-app",
        globalA: "value",
        globalB: "value",
        views: router([RootView], {
          params: ["globalA", "globalB"],
          transition: true,
        }),
        render: ({ views }) => html`${views}`,
      });

      return resolveTimeout(() => {});
    });

    describe("bootstrap root router", () => {
      beforeEach(() => {
        host = document.createElement("test-router-app");
      });

      afterEach(() => {
        if (host.parentElement) {
          host.parentElement.removeChild(host);
        }
      });

      it("returns empty array for not connected host", () => {
        expect(host.views).toEqual([]);
      });

      it("clears or restores state from the history", () => {
        window.history.replaceState(null, "", "/other_child/1");
        document.body.appendChild(host);

        let state;
        let url;

        return resolveTimeout(() => {
          // Clears URL and uses root view
          expect(window.location.pathname).toBe(browserUrl);
          expect(hybrids(host.views[0])).toBe(RootView);
          expect(hybrids(host.children[0])).toBe(RootView);

          host.querySelector("#Dialog").click();

          return resolveTimeout(() => {
            state = window.history.state;
            host.parentElement.removeChild(host);

            window.history.replaceState([state[0]], "", "/");

            host = document.createElement("test-router-app");
            document.body.appendChild(host);

            return resolveTimeout(() => {
              // Uses saved state from the window history
              expect(hybrids(host.children[0])).toBe(RootView);
              host.querySelector("#ChildView").click();

              return resolveTimeout(() => {
                state = window.history.state;
                url = window.location.pathname;
                host.parentElement.removeChild(host);

                return resolveTimeout(() => {
                  window.history.replaceState([state[0]], "", url);

                  host = document.createElement("test-router-app");
                  document.body.appendChild(host);

                  return resolveTimeout(() => {
                    // Clears state and uses root view
                    expect(hybrids(host.children[0])).toBe(ChildView);
                    state = window.history.state;
                    url = window.location.pathname;
                    host.parentElement.removeChild(host);

                    return resolveTimeout(() => {
                      window.history.replaceState([state[0]], "", url);

                      const Another = define({ tag: "test-router-another" });
                      define({
                        tag: "test-router-app-another",
                        views: router([Another]),
                        render: ({ views }) => html`${views}`, // prettier-ignore
                      });

                      host = document.createElement("test-router-app-another");
                      document.body.appendChild(host);

                      return resolveTimeout(() => {
                        // Clears not connected views and uses root view
                        expect(
                          constructors.get(host.children[0].constructor),
                        ).toBe(Another);
                        window.history.replaceState(null, "", browserUrl);
                      });
                    });
                  });
                });
              });
            });
          });
        });
      });
    });

    describe("connected", () => {
      beforeAll(() => {
        host = document.createElement("test-router-app");

        host.style.height = "200vh";
        host.style.width = "200vw";
        host.style.display = "block";

        window.history.replaceState(null, "", browserUrl);

        document.body.appendChild(host);

        return resolveTimeout(() => {});
      });

      afterAll(() => {
        if (host.parentElement) {
          host.parentElement.removeChild(host);
        }
      });

      it("throws when connecting root router twice", () => {
        const el = document.createElement("test-router-app");
        el.connectedCallback();

        return Promise.resolve().then(() => {
          expect(el.views).toEqual([]);
        });
      });

      it("does not throw when browser pushes null state", () => {
        const state = window.history.state;
        window.history.replaceState(null, "", "");
        const rootView = host.views[0];
        rootView.globalB = "value";

        return resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(RootView);
          expect(hybrids(host.children[0])).toBe(RootView);
          window.history.replaceState(state, "", "");
        });
      });

      it("displays root view", () =>
        resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(RootView);
          expect(hybrids(host.children[0])).toBe(RootView);

          expect(
            document.documentElement.getAttribute("router-transition"),
          ).toBe(null);
        }));

      it("navigates when browser pops a new url within the router", () =>
        resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(RootView);

          window.history.pushState(
            null,
            "",
            window.location.pathname + "#@test-router-child-view",
          );
          window.history.pushState(
            null,
            "",
            window.location.pathname + "#@test-router-child-view",
          );

          return resolveTimeout(() => {
            history.back();

            return resolveTimeout(() => {
              expect(hybrids(host.views[0])).toBe(ChildView);
              history.back();
              return resolveTimeout(() => {
                expect(hybrids(host.views[0])).toBe(RootView);
              });
            });
          }, 500);
        }));

      it("navigates when browser pops a new url outside the router", () =>
        resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(RootView);

          window.history.pushState(
            null,
            "",
            window.location.pathname + "#nope",
          );

          window.history.pushState(
            null,
            "",
            window.location.pathname + "#nope",
          );

          history.back();

          return resolveTimeout(() => {
            expect(hybrids(host.views[0])).toBe(RootView);
            history.back();
            return resolveTimeout(() => {});
          });
        }));

      it("saves and restores scroll position preserving focused element", () => {
        const input = host.querySelector("#input");
        const root = document.scrollingElement;
        input.focus();

        return resolveTimeout(() => {
          root.scrollTop = 20;
          root.scrollLeft = 20;

          const spyTop = spyOnProperty(
            root,
            "scrollTop",
            "set",
          ).and.callThrough();
          const spyLeft = spyOnProperty(
            root,
            "scrollLeft",
            "set",
          ).and.callThrough();

          host.querySelector("#ChildView").click();

          return resolveTimeout(() => {
            expect(hybrids(host.views[0])).toBe(ChildView);
            expect(spyTop.calls.mostRecent().args[0]).toBe(0);
            expect(spyLeft.calls.mostRecent().args[0]).toBe(0);

            expect(host.querySelector("div.overflow").scrollTop).toBe(100);

            host.querySelector("#RootView").click();

            return resolveTimeout(() => {
              expect(hybrids(host.views[0])).toBe(RootView);
              expect(document.activeElement).toBe(input);

              expect(spyTop.calls.mostRecent().args[0]).toBe(20);
              expect(spyLeft.calls.mostRecent().args[0]).toBe(20);

              host.querySelector("#ChildView").click();

              return resolveTimeout(() => {
                expect(spyTop.calls.mostRecent().args[0]).toBe(0);
                expect(spyLeft.calls.mostRecent().args[0]).toBe(0);

                host.querySelector("#RootViewScrollToTop").click();

                return resolveTimeout(() => {
                  expect(hybrids(host.views[0])).toBe(RootView);

                  root.scrollTop = 20;

                  host.querySelector("#RootView").click();

                  return resolveTimeout(() => {
                    expect(hybrids(host.views[0])).toBe(RootView);

                    expect(spyTop.calls.mostRecent().args[0]).toBe(0);
                    expect(spyLeft.calls.mostRecent().args[0]).toBe(0);
                  });
                });
              });
            });
          });
        });
      });

      it("navigate by pushing and pulling views from the stack", () => {
        expect(host.views[0].globalA).toBe(undefined);
        expect(host.views[0].globalB).toBe("value");

        expect(document.documentElement.getAttribute("router-transition")).toBe(
          "",
        );

        host.querySelector("#ChildView").click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(ChildView);
          expect(window.history.state.length).toBe(2);
          expect(router.backUrl().hash).toBe("#@test-router-root-view");
          expect(host.children[0].globalA).toBe("value");

          expect(
            document.documentElement.getAttribute("router-transition"),
          ).toBe("forward");

          host.querySelector("#OtherChildView").click();

          return resolveTimeout(() => {
            expect(hybrids(host.children[0])).toBe(OtherChildView);
            expect(window.history.state.length).toBe(3);
            expect(host.views.length).toBe(1);
            expect(router.backUrl().hash).toBe("#@test-router-child-view");
            expect(router.backUrl({ scrollToTop: true }).hash).toBe(
              "#@test-router-child-view?scrollToTop=1",
            );

            expect(
              document.documentElement.getAttribute("router-transition"),
            ).toBe("forward");

            window.history.back();

            return resolveTimeout(() => {
              expect(hybrids(host.children[0])).toBe(ChildView);
              expect(hybrids(host.children[0].views[0])).toBe(NestedViewOne);
              expect(window.history.state.length).toBe(2);
              expect(host.views[0].views[0].globalC).toBe("value");
              expect(host.views[0].views[0].globalA).toBe("");

              expect(
                document.documentElement.getAttribute("router-transition"),
              ).toBe("backward");

              host.querySelector("#NestedViewTwo").click();

              return resolveTimeout(() => {
                expect(hybrids(host.children[0])).toBe(ChildView);
                expect(hybrids(host.children[0].views[0])).toBe(NestedViewTwo);
                expect(window.history.state.length).toBe(3);

                expect(router.backUrl().hash).toBe("#@test-router-root-view");
                expect(router.backUrl({ nested: true }).hash).toBe(
                  "#@test-router-nested-view-one",
                );

                host.children[0].views[0].param = true;

                return resolveTimeout(() => {
                  expect(host.children[0].views[0].param).toBe(true);
                  expect(window.location.search).toBe("?param=1");

                  expect(
                    document.documentElement.getAttribute("router-transition"),
                  ).toBe("");

                  host.children[0].views[0].param = false;

                  return resolveTimeout(() => {
                    expect(host.children[0].views[0].param).toBe(false);
                    expect(window.location.search).toBe("");

                    host.querySelector("#RootView").click();

                    return resolveTimeout(() => {
                      expect(hybrids(host.children[0])).toBe(RootView);
                      expect(window.history.state.length).toBe(1);

                      host.querySelector("#Dialog").click();

                      return resolveTimeout(() => {
                        expect(hybrids(host.children[0])).toBe(RootView);
                        expect(hybrids(host.children[1])).toBe(Dialog);
                        expect(window.history.state.length).toBe(2);

                        expect(
                          document.documentElement.getAttribute(
                            "router-transition",
                          ),
                        ).toBe("forward dialog");

                        host.querySelector("#Dialog2").click();

                        return resolveTimeout(() => {
                          expect(hybrids(host.children[0])).toBe(RootView);
                          expect(hybrids(host.children[1])).toBe(Dialog);
                          expect(hybrids(host.children[2])).toBe(Dialog2);
                          expect(window.history.state.length).toBe(3);

                          host.querySelector("#Dialog2Back").click();

                          return resolveTimeout(() => {
                            expect(hybrids(host.children[0])).toBe(RootView);
                            expect(hybrids(host.children[1])).toBe(Dialog);
                            expect(window.history.state.length).toBe(2);

                            expect(
                              document.documentElement.getAttribute(
                                "router-transition",
                              ),
                            ).toBe("backward dialog");

                            const keyEventEsc = new KeyboardEvent("keydown", {
                              key: "Escape",
                            });
                            const keyEventEnter = new KeyboardEvent("keydown", {
                              key: "Enter",
                            });
                            host.children[1].dispatchEvent(keyEventEnter);
                            host.children[1].dispatchEvent(keyEventEsc);

                            return resolveTimeout(() => {
                              expect(hybrids(host.children[0])).toBe(RootView);
                              expect(window.history.state.length).toBe(1);
                            });
                          });
                        });
                      });
                    });
                  });
                });
              });
            });
          });
        });
      });

      it("navigates to other child and replaces whole stack it with another view", () => {
        host.querySelector("#ChildView").click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(ChildView);
          host.querySelector("#OtherChildView").click();

          return resolveTimeout(() => {
            expect(hybrids(host.children[0])).toBe(OtherChildView);
            host.querySelector("#MultipleViewFromOtherChild").click();

            return resolveTimeout(() => {
              expect(hybrids(host.children[0])).toBe(MultipleView);
              window.history.back();

              return resolveTimeout(() => {
                expect(hybrids(host.children[0])).toBe(RootView);
              });
            });
          });
        });
      });

      it("navigates to other child and replaces current stack it with another view", () => {
        host.querySelector("#ChildView").click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(ChildView);
          host.querySelector("#MultipleViewFromChild").click();

          return resolveTimeout(() => {
            expect(hybrids(host.children[0])).toBe(MultipleView);

            expect(
              document.documentElement.getAttribute("router-transition"),
            ).toBe("replace");

            window.history.back();

            return resolveTimeout(() => {
              expect(hybrids(host.children[0])).toBe(RootView);
            });
          });
        });
      });

      it("navigates to multiple view without url", () => {
        host.querySelector("#MultipleView").click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(MultipleView);
          expect(host.views[0].value).toBe("test");
          expect(host.views[0].param).toBe(1);

          const view = host.views[0];

          host.querySelector("#MultipleViewCurrent").click();

          return resolveTimeout(() => {
            expect(host.views[0]).toBe(view);

            host.querySelector("#MultipleViewCurrentOther").click();

            return resolveTimeout(() => {
              expect(host.views[0]).not.toBe(view);
              window.history.back();

              return resolveTimeout(() => {
                expect(host.views[0]).toBe(view);
                window.history.back();

                return resolveTimeout(() => {
                  expect(hybrids(host.children[0])).toBe(RootView);
                });
              });
            });
          });
        });
      });

      it("navigates to multiple view with url", () => {
        host.querySelector("#MultipleViewWithUrl").click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(MultipleViewWithUrl);
          expect(host.views[0].value).toBe("test");
          expect(host.views[0].param).toBe(1);

          const view = host.views[0];

          host.querySelector("#MultipleViewCurrent").click();

          return resolveTimeout(() => {
            expect(host.views[0]).toBe(view);

            host.querySelector("#MultipleViewCurrentOther").click();

            return resolveTimeout(() => {
              expect(host.views[0]).toBe(view);
              expect(host.views[0].param).toBe(2);

              host.querySelector("#MultipleViewCurrentOtherPath").click();

              return resolveTimeout(() => {
                expect(host.views[0]).not.toBe(view);
                expect(host.views[0].value).toBe("other");

                window.history.back();

                return resolveTimeout(() => {
                  expect(host.views[0]).toBe(view);
                  window.history.back();

                  return resolveTimeout(() => {
                    expect(hybrids(host.children[0])).toBe(RootView);
                  });
                });
              });
            });
          });
        });
      });

      it("skips navigation when ctrl or shift key is pressed", () => {
        const preventClick = (e) => e.preventDefault();
        const anchor = host.querySelector("#ChildView");

        document.addEventListener("click", preventClick);

        const ctrlEvt = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          view: window,
          ctrlKey: true,
        });

        anchor.dispatchEvent(ctrlEvt);

        const metaEvt = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          view: window,
          metaKey: true,
        });

        anchor.dispatchEvent(metaEvt);

        document.removeEventListener("click", preventClick);

        return resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(RootView);
        });
      });

      it("skips navigation by form with outer action", () => {
        const preventFormSubmit = (e) => e.preventDefault();

        document.addEventListener("submit", preventFormSubmit);

        const form = host.querySelector("#form-with-outer-action");
        const button = host.querySelector("#form-with-outer-action button");

        form.action = "0139eu0923r0923ur";
        button.click();

        form.action = "https://google.com";
        button.click();

        document.removeEventListener("submit", preventFormSubmit);

        return resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(RootView);
        });
      });

      it("navigates by form submission", () => {
        const button = host.querySelector("#form-with-action button");
        button.click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(ChildView);
          window.history.back();

          return resolveTimeout(() => {});
        });
      });

      it("navigates by form submission with resolve promise", () => {
        const button = host.querySelector("#form-with-resolve button");
        button.click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(OtherChildView);
          window.history.back();

          return resolveTimeout(() => {});
        });
      });

      it("navigates by link with resolve promise", () => {
        const button = host.querySelector("#ChildViewDelayed");
        button.click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(ChildView);
          window.history.back();

          return resolveTimeout(() => {});
        });
      });

      it("cancels and navigates by link with resolve promise", () => {
        host.querySelector("#ChildViewDelayed").click();
        host.querySelector("#OtherChildViewDelayed").click();

        return resolveTimeout(() => {
          expect(hybrids(host.children[0])).toBe(OtherChildView);
          window.history.back();

          return resolveTimeout(() => {});
        });
      });

      it("does not save object-based parameters to router state", () =>
        resolveTimeout(() => {
          host.views[0].objectParam = { a: 1 };

          return resolveTimeout(() => {
            expect(window.history.state[0].params.objectParam).toBe(undefined);
          });
        }));
    });

    describe("url() -", () => {
      it("returns empty string for not connected view", () => {
        const MyElement = { tag: "test-router-my-element" };
        expect(router.url(MyElement)).toBe("");
      });

      it("throws for duplicated parameters in URL from definition", () => {
        const desc = router([
          define({
            [router.connect]: { url: "/:test?test" },
            tag: "test-router-url-error-one",
          }),
        ]);

        expect(() =>
          desc.connect(document.createElement("div"), "", () => {}),
        ).toThrow();
      });

      it("throws for duplicated parameters in URL in property", () => {
        const desc = router([
          define({
            [router.connect]: { url: "/:render" },
            tag: "test-router-url-error-two",
          }),
        ]);

        expect(() =>
          desc.connect(document.createElement("div"), "", () => {}),
        ).toThrow();
      });

      describe("with connected router", () => {
        beforeAll(() => {
          host = document.createElement("test-router-app");
          document.body.appendChild(host);
        });

        afterAll(() => {
          document.body.removeChild(host);
        });

        describe("without 'url' option", () => {
          it("returns URL with hash for view with not set 'url' option", () => {
            const url = router.url(RootView, { param: false });
            expect(url).toBeInstanceOf(URL);
            expect(url.hash).toBe("#@test-router-root-view?param=");
          });
        });

        describe("with 'url' option", () => {
          it("throws an error for missing parameter", () => {
            expect(() =>
              router.url(NestedViewTwo, { otherParam: 1 }),
            ).toThrow();
          });

          it("does not throws an error when set meta parameter", () => {
            expect(() =>
              router.url(NestedViewTwo, { value: "", scrollToTop: true }),
            ).not.toThrow();
          });

          it("returns URL with pathname", () => {
            const url = router.url(OtherChildView);
            expect(url).toBeInstanceOf(URL);
            expect(url.hash).toBe("");
            expect(url.pathname).toBe("/other_url_child");
            expect(url.search).toBe("");
          });

          it("returns URL with parameter and search", () => {
            const url = router.url(NestedViewTwo, {
              value: 1,
              param: false,
            });
            expect(url).toBeInstanceOf(URL);
            expect(url.hash).toBe("");
            expect(url.pathname).toBe("/nested/1/test");
            expect(url.search).toBe("?param=");
          });
        });
      });
    });

    describe("currentUrl() -", () => {
      it("returns an empty string when no router is connected", () => {
        window.history.replaceState(null, "", browserUrl);
        expect(router.currentUrl()).toBe("");
      });

      it("returns an url to the current OtherChildWithLongerUrl view", () => {
        window.history.replaceState(null, "", "/a/other_url_child/other");

        host = document.createElement("test-router-app");
        document.body.appendChild(host);

        return resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(OtherChildWithLongerUrl);
          expect(router.currentUrl().pathname).toBe("/a/other_url_child/other");
          expect(router.currentUrl({ param: true }).search).toBe("?param=1");

          document.body.removeChild(host);
        });
      });

      it("returns an url to the current OtherChild view", () => {
        window.history.replaceState(null, "", "/other_url_child?param=1");

        host = document.createElement("test-router-app");
        document.body.appendChild(host);

        return resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(OtherChildView);
          expect(host.views[0].param).toBe(true);
          expect(router.currentUrl().pathname).toBe("/other_url_child");
          expect(router.currentUrl({ param: true }).search).toBe("?param=1");

          document.body.removeChild(host);
        });
      });

      it("returns an url to the current nested view", () => {
        window.history.replaceState(null, "", "/nested/1/test");

        host = document.createElement("test-router-app");
        document.body.appendChild(host);

        return resolveTimeout(() => {
          expect(router.currentUrl().pathname).toBe("/nested/1/test");
          expect(router.currentUrl({ param: true }).search).toBe("?param=1");

          document.body.removeChild(host);
        });
      });
    });

    describe("navigate() -", () => {
      it("throws when no router is connected", () => {
        window.history.replaceState(null, "", browserUrl);
        expect(() => router.navigate(RootView)).toThrow();
      });

      describe("with connected router", () => {
        beforeEach(() => {
          window.history.replaceState(null, "", browserUrl);
          host = document.createElement("test-router-app");
          document.body.appendChild(host);

          return resolveTimeout(() => {});
        });

        afterEach(() => {
          document.body.removeChild(host);
        });

        it("throws for not connected view", () => {
          expect(() => router.navigate({ tag: "test-router-nope" })).toThrow();
        });

        it("navigates to the view with params and dispatches event", () => {
          const spy = jasmine.createSpy("navigate");
          host.addEventListener("navigate", spy);

          router.navigate(MultipleViewWithUrl, { value: "test", param: 1 });

          expect(spy).toHaveBeenCalledTimes(1);
          expect(spy.calls.mostRecent().args[0].detail.url.pathname).toBe(
            "/multiple/test/test",
          );

          return resolveTimeout(() => {
            expect(hybrids(host.views[0])).toBe(MultipleViewWithUrl);
            expect(host.views[0].value).toBe("test");
            expect(host.views[0].param).toBe(1);
            expect(window.location.pathname).toBe("/multiple/test/test");
          });
        });

        it("navigates to the view without url option", () => {
          router.navigate(ChildView);

          return resolveTimeout(() => {
            expect(hybrids(host.views[0])).toBe(ChildView);
            expect(window.history.state[0].id).toBe("test-router-child-view");
          });
        });

        it("navigates back to the parent view", () => {
          router.navigate(ChildView);

          return resolveTimeout(() => {
            router.navigate(RootView);

            return resolveTimeout(() => {
              expect(hybrids(host.views[0])).toBe(RootView);
              expect(window.history.state.length).toBe(1);
            });
          });
        });

        it("throws when called inside of the navigate event listener", () => {
          let error;
          host.addEventListener("navigate", () => {
            try {
              router.navigate(RootView);
            } catch (e) {
              error = e;
            }
          });

          router.navigate(ChildView);
          expect(error).toBeInstanceOf(Error);

          return resolveTimeout(() => {
            expect(hybrids(host.views[0])).toBe(ChildView);
          });
        });
      });
    });

    describe("active() -", () => {
      afterEach(() => {
        if (host && host.parentElement) {
          host.parentElement.removeChild(host);
        }
      });

      it("returns false when no router is connected", () => {
        window.history.replaceState(null, "");
        expect(router.active(RootView)).toBe(false);
      });

      it("returns boolean value for views", () => {
        window.history.replaceState(null, "", browserUrl);
        host = document.createElement("test-router-app");
        document.body.appendChild(host);

        return resolveTimeout(() => {
          expect(() => router.active({})).toThrow();

          expect(router.active(RootView)).toBe(true);
          expect(router.active(ChildView)).toBe(false);
          expect(router.active([RootView])).toBe(true);
          expect(router.active([RootView, ChildView])).toBe(true);

          host.querySelector("#ChildView").click();

          return resolveTimeout(() => {
            expect(router.active(RootView)).toBe(false);
            expect(router.active(RootView, { stack: true })).toBe(true);
            expect(router.active(ChildView)).toBe(true);
            expect(router.active([RootView])).toBe(false);
            expect(router.active([RootView, ChildView])).toBe(true);
          });
        });
      });
    });
  });

  it("keeps nested entry and parent parameters when view parameters change", () => {
    const Child = define({
      tag: "test-router-history-params-child",
      value: "",
    });

    const Parent = define({
      tag: "test-router-history-params-parent",
      tab: "",
      views: router([Child]),
      render: ({ views }) => html`${views}`,
    });

    define({
      tag: "test-router-history-params",
      views: router([Parent]),
      render: ({ views }) => html`${views}`,
    });

    window.history.replaceState(null, "", browserUrl);

    const el = document.createElement("test-router-history-params");
    document.body.appendChild(el);

    return resolveTimeout(() => {
      const parent = el.querySelector(Parent.tag);
      parent.tab = "settings";

      return resolveTimeout(() => {
        expect(window.history.state).toEqual([
          {
            id: Parent.tag,
            params: { tab: "settings" },
            nested: { id: Child.tag, params: {} },
          },
        ]);

        parent.querySelector(Child.tag).value = "test";

        return resolveTimeout(() => {
          expect(window.history.state).toEqual([
            {
              id: Parent.tag,
              params: { tab: "settings" },
              nested: { id: Child.tag, params: { value: "test" } },
            },
          ]);

          document.body.removeChild(el);
        });
      });
    });
  });

  if (document.startViewTransition) {
    it("restores layout when the view transition is skipped", () => {
      const Other = define({ tag: "test-router-skipped-transition-other" });

      const Home = define({
        tag: "test-router-skipped-transition-home",
        [router.connect]: { stack: [Other] },
        render: () => html`<a href="${router.url(Other)}"></a>`,
      });

      define({
        tag: "test-router-skipped-transition",
        stack: router([Home]),
        render: ({ stack }) => html`${stack}`.use(html.transition),
      });

      window.history.replaceState(null, "", browserUrl);

      const el = document.createElement("test-router-skipped-transition");
      document.body.appendChild(el);

      return resolveTimeout(async () => {
        // The initial render also runs a transition - wait until it is done,
        // so the navigation below starts a new one
        await html.transition.instance?.finished;

        const startViewTransition = document.startViewTransition;
        spyOn(document, "startViewTransition").and.callFake((callback) => {
          const viewTransition = startViewTransition.call(document, callback);
          viewTransition.skipTransition();
          return viewTransition;
        });

        // Records the view displayed at the moment the layout is restored
        const views = [];
        spyOn(HTMLElement.prototype, "focus").and.callFake(() =>
          views.push(hybrids(el.children[0])),
        );

        el.querySelector("a").click();

        return resolveTimeout(async () => {
          expect(views).toEqual([Other]);

          document.body.removeChild(el);
          await html.transition.instance?.finished;
        });
      });
    });
  }

  describe("backUrl() -", () => {
    it("returns an empty string when no router is connected", () => {
      window.history.replaceState(null, "", browserUrl);
      expect(router.backUrl()).toBe("");
    });

    describe("for stacked view as an entry point", () => {
      let NestedOne;
      let NestedTwo;
      let Child;
      let OtherChild;
      let Home;

      beforeAll(() => {
        NestedOne = define({
          [router.connect]: {
            url: "/child",
          },
          tag: "test-router-child-nested-back-url",
        });

        Child = define({
          tag: "test-router-child-back-url",
          nestedViews: router([NestedOne]),
          render: () => html` <a href="${router.url(Home)}">Home</a> `,
        });

        NestedTwo = define({
          [router.connect]: {
            url: "/nested_two",
          },
          tag: "test-router-child-nested-two-back-url",
        });

        OtherChild = define({
          [router.connect]: {
            stack: [NestedTwo],
            guard: () => true,
          },
          tag: "test-router-other-child-back-url",
        });

        Home = define({
          [router.connect]: { stack: [Child, OtherChild] },
          tag: "test-router-home-back-url",
          render: () => html` <a href="${router.guardUrl()}">Child</a> `,
        });

        define({
          tag: "test-router-app-back-url",
          views: router([Home]),
          render: ({ views }) => html`${views}`, // prettier-ignore
        });
      });

      afterAll(() => {
        window.history.replaceState(null, "", browserUrl);
        return resolveTimeout(() => {});
      });

      beforeEach(() => {
        host = document.createElement("test-router-app-back-url");
      });

      afterEach(() => {
        if (host.parentElement) {
          document.body.removeChild(host);
        }
      });

      it("returns a parent url", () => {
        window.history.replaceState(null, "", "/child");
        document.body.appendChild(host);

        return resolveTimeout(() => {
          expect(router.backUrl().hash).toBe("#@test-router-home-back-url");
          expect(router.backUrl({ nested: true }).hash).toBe(
            "#@test-router-child-back-url",
          );
        });
      });

      it("returns an empty string when root is active", () => {
        window.history.replaceState(null, "", browserUrl);
        document.body.appendChild(host);

        return resolveTimeout(() => {
          expect(router.backUrl()).toBe("");
        });
      });

      it("returns closest not guarded view", () => {
        window.history.replaceState(null, "", "/nested_two");
        document.body.appendChild(host);

        return resolveTimeout(() => {
          expect(router.backUrl().hash).toBe("#@test-router-home-back-url");
          expect(router.backUrl({ nested: true }).hash).toBe(
            "#@test-router-home-back-url",
          );
        });
      });

      it("returns empty string when no unguarded view is in the tree", () => {
        const ChildUnguarded = define({ tag: "test-router-child-unguarded" });

        define({
          tag: "test-router-app-unguarded",
          views: router([
            define({
              [router.connect]: {
                stack: [ChildUnguarded],
                guard: () => true,
              },
              tag: "test-router-home-view-unguarded",
            }),
          ]),
          render: ({ views }) => html`${views}`, // prettier-ignore
        });

        const guardedHost = document.createElement("test-router-app-unguarded");

        window.history.replaceState(null, "", browserUrl);
        document.body.appendChild(guardedHost);

        return resolveTimeout(() => {
          expect(router.backUrl()).toBe("");
          expect(hybrids(guardedHost.views[0])).toBe(ChildUnguarded);
          document.body.removeChild(guardedHost);
        });
      });
    });
  });

  describe("guardUrl() -", () => {
    it("returns an empty string when no router is connected", () => {
      window.history.replaceState(null, "", browserUrl);
      expect(router.guardUrl()).toBe("");
    });

    describe("", () => {
      let guardFlag;

      beforeAll(() => {
        ChildView = define({
          [router.connect]: {
            url: "/child",
          },
          tag: "test-router-child-view",
        });

        OtherChildView = define({
          tag: "test-router-other-child-view",
          [router.connect]: {
            url: "/other_child",
          },
          render: () => html`
            <a href="${router.url(RootView)}" id="RootView">RootView</a>
          `,
        });

        RootView = define({
          [router.connect]: {
            stack: [ChildView, OtherChildView],
            guard: () => {
              if (!guardFlag) throw Error("guard failed");
              return guardFlag;
            },
          },
          tag: "test-router-root-view",
          render: () => html`
            <a href="${router.url(OtherChildView)}" id="OtherChildView"
              >OtherChildView</a
            >
          `,
        });

        define({
          tag: "test-router-app-guard-url",
          views: router([RootView]),
          render: ({ views }) => html`${views}`, // prettier-ignore
        });

        host = document.createElement("test-router-app-guard-url");
        document.body.appendChild(host);

        return resolveTimeout(() => {});
      });

      afterAll(() => {
        window.history.replaceState(null, "", browserUrl);
        document.body.removeChild(host);
      });

      it("shows parent guarded view and navigate to other child", () => {
        expect(hybrids(host.views[0])).toBe(RootView);
        expect(router.guardUrl().pathname).toBe("/child");

        guardFlag = false;
        let el = host.querySelector("#OtherChildView");
        el.click();

        return resolveTimeout(() => {
          expect(hybrids(host.views[0])).toBe(RootView);
          expect(router.guardUrl().pathname).toBe("/other_child");

          guardFlag = true;

          el.click();

          return resolveTimeout(() => {
            expect(router.guardUrl()).toBe("");
            expect(hybrids(host.views[0])).toBe(OtherChildView);
            el = host.querySelector("#RootView");

            expect(el.hash).toBe("#@test-router-root-view");
            el.click();

            return resolveTimeout(() => {
              expect(hybrids(host.views[0])).toBe(ChildView);
            });
          });
        });
      });
    });
  });

  describe("debug()", () => {
    let app;
    afterEach(() => {
      if (app) document.body.removeChild(app);
      router.debug(false);
    });

    it("when called turns on logging", () => {
      router.debug();

      const OtherNestedDebug = define({
        tag: "test-router-other-nested-debug-view",
        param: "",
      });

      const NestedDebug = define({
        tag: "test-router-nested-debug-view",
        render: () => html`
          <a
            href="${router.url(OtherNestedDebug, { param: "test" })}"
            id="other-nested-debug"
            >OtherNestedDebug</a
          >
        `,
      });

      const HomeDebug = define({
        tag: "test-router-home-debug-view",
        stack: router([NestedDebug, OtherNestedDebug]),
        render: ({ stack }) => html`${stack}`, // prettier-ignore
      });

      define({
        tag: "test-router-debug",
        stack: router(HomeDebug),
        render: ({ stack }) => html`${stack}`, // prettier-ignore
      });

      app = document.createElement("test-router-debug");
      expect(app.stack).toEqual([]);

      document.body.appendChild(app);

      const spy = spyOn(console, "groupCollapsed");

      return resolveTimeout(() => {
        expect(spy).toHaveBeenCalled();
        app.querySelector("#other-nested-debug").click();

        return resolveTimeout(() => {
          expect(spy).toHaveBeenCalled();
        });
      });
    });
  });

  // Keep it as the last test - when it fails, the root router is never released,
  // so no other router can be connected to the document
  it("navigates to the nested view after HMR update", () => {
    let NestedTwo;

    // HMR runs updated modules again, so the same elements are redefined
    function defineViews() {
      NestedTwo = define({ tag: "test-router-hmr-nested-two" });

      const NestedOne = define({
        tag: "test-router-hmr-nested-one",
        [router.connect]: { stack: [NestedTwo] },
      });

      const Home = define({
        tag: "test-router-hmr-home",
        views: router([NestedOne]),
        render: ({ views }) => html`${views}`,
      });

      define({
        tag: "test-router-hmr",
        views: router([Home]),
        render: ({ views }) => html`${views}`,
      });
    }

    defineViews();
    window.history.replaceState(null, "", browserUrl);

    const el = document.createElement("test-router-hmr");
    document.body.appendChild(el);

    return resolveTimeout(() => {
      router.navigate(NestedTwo);

      return resolveTimeout(() => {
        // The update clears the history only when it has more than one entry
        expect(window.history.state.length).toBe(2);

        defineViews();

        return resolveTimeout(() => {
          router.navigate(NestedTwo);

          return resolveTimeout(() => {
            expect(hybrids(el.children[0].children[0])).toBe(NestedTwo);

            document.body.removeChild(el);
          });
        });
      });
    });
  });
});
